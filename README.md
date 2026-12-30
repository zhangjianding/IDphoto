# 证件照助手

首次克隆后，先运行 `start-image-service.ps1` 生成本地配置并启动服务，再在微信开发者工具中打开项目根目录。页面流程为选择规格、拍照或相册选图、自动抠图、预览调整底色、保存相册。

## 启动本地图像服务

需要 Node.js 20 或更新版本。运行项目根目录的 `start-image-service.ps1`。脚本会在缺少依赖或模型时安装并下载，服务监听 `127.0.0.1:8765`。开发工具使用期间需要保持服务运行。本次开发环境已启动服务。

默认使用轻量 BiRefNet Lite 512 模型，约 98 MB。运行 `start-image-service.ps1 -Profile quality` 可切换到约 490 MB 的原始人像模型。两种模型均保存在 `image-service/models/`，下载时校验 SHA-256，支持中断后继续下载。切换前请先结束正在运行的图像服务。

轻量模型使用 [BiRefNet Lite 512 ONNX](https://huggingface.co/shozebDev/birefnet-lite-512-onnx) 导出，原模型见 [BiRefNet Portrait](https://huggingface.co/onnx-community/BiRefNet-portrait-ONNX)。轻量模式速度更快，发丝和复杂边缘可能有差异。可用 `node scripts/benchmark-portrait.mjs <照片路径>` 测量处理时间，设置环境变量 `IDPHOTO_MODEL_PROFILE=quality` 可测试原模型。

自然肤质预览使用 [MediaPipe 人脸关键点 ONNX](https://huggingface.co/NardoCreations/mediapipe-face-onnx) 定位面部区域，按局部色调淡化深色和偏红瑕疵，轻微提亮眼下及肤色。启动脚本会下载并校验约 5 MB 的模型。检测仅定位面部，不识别身份。效果受光线、眼镜和照片清晰度影响。优化版目前仅提供带水印预览，支付尚未接入。

优化预览还包含保守的降噪、JPEG 块边界平滑、曝光与偏色校正和锐化。低分辨率照片使用 Lanczos 插值放大至最多 1.5 倍。处理基于已有像素，无法准确还原已经丢失的眉眼、唇纹或发丝细节。

### GFPGAN 人脸修复

肤质优化预览现在使用 GFPGAN v1.4。Node 图像服务调用本机 Python 工作进程，普通抠图仍可独立运行。GFPGAN 会生成可能并非原貌的细节，当前将修复结果以 45% 强度融合。请勿将生成细节当作真实证件信息。

使用 Python 3.10 创建 `.tools/gfpgan-venv` 虚拟环境。先安装匹配的 PyTorch 和 torchvision，再安装其余依赖。Windows CUDA 12.1 可按 [PyTorch 版本说明](https://pytorch.org/get-started/previous-versions/) 安装 `torch==2.1.2+cu121` 和 `torchvision==0.16.2+cu121`。Linux CPU 使用同版本的 `+cpu` 构建。

Windows PowerShell 安装示例

```powershell
py -3.10 -m venv .tools/gfpgan-venv
.\.tools\gfpgan-venv\Scripts\python.exe -m pip install torch==2.1.2 torchvision==0.16.2 --index-url https://download.pytorch.org/whl/cu121
.\.tools\gfpgan-venv\Scripts\python.exe -m pip install setuptools==69.5.1 wheel numpy==1.26.4
.\.tools\gfpgan-venv\Scripts\python.exe -m pip install --no-build-isolation -r image-service/requirements-gfpgan.txt
```

Linux CPU 安装示例

```bash
python3.10 -m venv .tools/gfpgan-venv
source .tools/gfpgan-venv/bin/activate
python -m pip install torch==2.1.2 torchvision==0.16.2 --index-url https://download.pytorch.org/whl/cpu
python -m pip install setuptools==69.5.1 wheel numpy==1.26.4
python -m pip install --no-build-isolation -r image-service/requirements-gfpgan.txt
```

Windows 运行 `./start-gfpgan.ps1 -Device cuda`。Linux 运行 `IDPHOTO_GFPGAN_DEVICE=cpu bash start-gfpgan.sh`。随后在另一终端启动原有 Node 图像服务。首次启动会下载约 349 MB 的权重。可通过 `IDPHOTO_PYTHON` 指定 Linux Python 路径，`IDPHOTO_TORCH_THREADS` 调整 CPU 线程数。默认工作进程监听本机 8770 端口。

小程序通过 `miniprogram/utils/config.js` 配置抠图地址。服务返回透明人像，切换底色时在小程序内重新合成，不会重复上传照片。发丝和复杂背景的边缘效果取决于原图。

开发工具使用本机地址。真机开发调试使用 `miniprogram/utils/config.js` 中的 `lanUrl`，当前配置为电脑的 `192.168.100.100`。手机和电脑需要处于同一可信局域网，并在开发工具中使用局域网调试。电脑地址变化时更新 `lanUrl`，然后重启服务。若连接失败，检查网络是否允许设备互访和防火墙是否允许该服务。

局域网调试会将照片发送到电脑，页面会先请求同意。上线需部署带身份验证、限流和照片清理机制的 HTTPS 服务，移除开发地址和开发密钥，配置微信合法域名，并在隐私指引中说明图片处理方式。当前本地服务仅供开发使用。

## 功能范围

- 首页提供热门尺寸和热门场景两个标签，支持搜索规格。场景使用参考尺寸，具体要求需核对机构公告。
- 底部导航包含首页、工具和我的。工具提供换底色、压缩、改尺寸和打印排版入口。正装换装入口已预留。
- 我的页面提供照片、制作记录、订单和常见问题。订单需要后续接入支付。
- 拍照或选图后自动抠图，预览页切换允许的底色、调整裁切缩放。
- 按规格像素保存，支持查看和删除本地照片记录。
- 磨皮、换正装和微信支付尚未接入。对禁止美化的规格关闭相关入口。

部分报名系统要求使用官方照片处理工具，规格与受理规则以当期公告为准。自动抠图不能保证通过审核。来源见 [项目计划](PROJECT_PLAN.md)。
