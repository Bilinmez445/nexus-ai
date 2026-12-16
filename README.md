# NEXUS AI v2.1 — Local Intelligence

NEXUS AI, küçük bir dil modelini doğrudan tarayıcıda çalıştıran statik bir web uygulamasıdır.

## Kullanım
1. Siteyi HTTPS üzerinden açın (GitHub Pages uygundur).
2. Model ayarları bölümünü açın.
3. Modeli yükle seçeneğine basın.
4. İlk model indirmesinin tamamlanmasını bekleyin.

Model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
Runtime: Transformers.js + ONNX Runtime Web.

## Gereksinimler
- Güncel Chrome veya Edge önerilir.
- İlk model indirmesi için internet gerekir.
- WebGPU varsa hızlandırma denenir; başarısız olursa WASM ile tekrar denenir.
- 0.5B parametreli Q4 model bile RAM ve GPU belleği kullanır; 4 GB RAM'li bilgisayarlarda yavaşlık veya bellek hatası yaşanabilir.

## Gizlilik
Sohbet metinleri harici bir sohbet API'sine gönderilmez; çıkarım tarayıcıda yapılır. İlk açılışta JavaScript kütüphaneleri CDN'den, model dosyaları Hugging Face'ten indirilir. Sohbet geçmişi tarayıcının yerel depolama alanında kalır. Tarayıcı verileri silinirse sohbet geçmişi silinir. Önbellek temizlenirse model yeniden indirilebilir.

## Teknik
- HTML / CSS / JavaScript
- Transformers.js 3.8.1
- Marked + DOMPurify
- GitHub Pages
