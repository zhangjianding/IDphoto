"""Local GFPGAN v1.4 worker. The Node service supplies face landmarks for alignment."""
import base64
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import cv2
import numpy as np
import torch
from gfpgan.archs.gfpganv1_clean_arch import GFPGANv1Clean

DEVICE = os.environ.get('IDPHOTO_GFPGAN_DEVICE', 'auto')
if DEVICE == 'auto':
    DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'
if DEVICE not in ('cpu', 'cuda'):
    raise RuntimeError('IDPHOTO_GFPGAN_DEVICE must be auto, cpu or cuda')
torch.set_num_threads(max(1, min(8, int(os.environ.get('IDPHOTO_TORCH_THREADS', '4')))))
model = GFPGANv1Clean(out_size=512, num_style_feat=512, channel_multiplier=2,
                     decoder_load_path=None, fix_decoder=False, num_mlp=8,
                     input_is_latent=True, different_w=True, narrow=1, sft_half=True)
weights = Path(os.environ.get('IDPHOTO_GFPGAN_WEIGHTS', Path(__file__).parent / 'models/gfpgan/GFPGANv1.4.pth'))
checkpoint = torch.load(weights, map_location='cpu', weights_only=True)
model.load_state_dict(checkpoint.get('params_ema', checkpoint.get('params')), strict=True)
model = model.eval().to(DEVICE)


def restore(payload):
    image = cv2.imdecode(np.frombuffer(base64.b64decode(payload['png']), np.uint8), cv2.IMREAD_UNCHANGED)
    if image is None or image.ndim != 3 or image.shape[2] != 4:
        raise ValueError('Expected an RGBA PNG')
    points = np.asarray(payload['points'], dtype=np.float32)
    if points.shape != (5, 2) or not np.isfinite(points).all():
        raise ValueError('Expected five alignment points')
    target = np.float32([[192.98, 239.95], [318.90, 240.19], [256.63, 314.02],
                         [202.79, 371.41], [313.43, 371.15]])
    matrix, _ = cv2.estimateAffinePartial2D(points, target, method=cv2.LMEDS)
    if matrix is None:
        raise ValueError('Face alignment failed')
    face = cv2.warpAffine(image[:, :, :3], matrix, (512, 512), borderMode=cv2.BORDER_REFLECT_101)
    tensor = torch.from_numpy(cv2.cvtColor(face, cv2.COLOR_BGR2RGB).transpose(2, 0, 1).copy()).float()
    tensor = (tensor / 127.5 - 1).unsqueeze(0).to(DEVICE)
    with torch.inference_mode():
        result = model(tensor, return_rgb=False, weight=0.5)[0][0].clamp(-1, 1)
    result = ((result.permute(1, 2, 0).cpu().numpy() + 1) * 127.5).round().astype(np.uint8)
    result = cv2.cvtColor(result, cv2.COLOR_RGB2BGR)
    mask = np.zeros((512, 512), np.float32)
    cv2.ellipse(mask, (256, 305), (135, 170), 0, 0, 360, 1, -1)
    mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=16)
    inverse = cv2.invertAffineTransform(matrix)
    h, w = image.shape[:2]
    restored = cv2.warpAffine(result, inverse, (w, h))
    alpha = cv2.warpAffine(mask, inverse, (w, h))[:, :, None] * 0.45
    image[:, :, :3] = np.clip(image[:, :, :3] * (1 - alpha) + restored * alpha, 0, 255).astype(np.uint8)
    ok, encoded = cv2.imencode('.png', image)
    if not ok:
        raise ValueError('PNG encoding failed')
    return base64.b64encode(encoded).decode('ascii')


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        body = json.dumps(data).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(200, {'ready': True, 'device': DEVICE}) if self.path == '/health' else self.reply(404, {})

    def do_POST(self):
        if self.path != '/restore':
            return self.reply(404, {})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 24 * 1024 * 1024:
                return self.reply(413, {'error': 'image size'})
            self.reply(200, {'png': restore(json.loads(self.rfile.read(size)))})
        except Exception as error:
            print('GFPGAN restoration failed:', error, flush=True)
            self.reply(500, {'error': 'restoration failed'})

    def log_message(self, *_):
        pass


if __name__ == '__main__':
    port = int(os.environ.get('IDPHOTO_GFPGAN_PORT', '8770'))
    print(f'GFPGAN ready on CPU/CUDA device {DEVICE}, port {port}', flush=True)
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()
