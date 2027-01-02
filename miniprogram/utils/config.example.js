// Copy to config.js for local development, or run start-image-service.ps1.
module.exports = {
  activeServer: 'local', // local | tencent | tianhuo
  tianhuoKey: '', // 天火云独立开发密钥
  tencentKey: '', // 腾讯云试用服务默认沿用 devKey
  segmentationUrl: 'http://127.0.0.1:8766/segment',
  lanUrl: 'http://YOUR_COMPUTER_LAN_IP:8766/segment',
  devKey: 'GENERATE_A_RANDOM_LOCAL_KEY'
}
