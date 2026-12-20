# Digital Wedding Invitation — Kholil & Rahma

Website undangan pernikahan digital yang dibangun sendiri (custom, tanpa template) dengan fokus pada tampilan mobile-first, interaktivitas real-time, dan performa ringan.

## Fitur Utama
- Mobile-First Maroon & Gold UI: Desain responsif dengan tipografi Playfair Display dan Montserrat, animasi halus, serta palet warna maroon (#800000) dan emas (#d4af37).
- RSVP & Ucapan Real-Time: Terhubung ke Firebase Realtime Database lengkap dengan validasi anti-duplikat dan pembatasan pengiriman per tamu.
- Digital Photobooth Interaktif: Fitur kamera langsung di dalam halaman undangan dengan mode foto tunggal dan 3-photo strip berbingkai maroon-emas.
- **Custom Guest Link Generator (share.html)**: Halaman khusus untuk membuat tautan undangan personalisasi yang siap dibagikan ke WhatsApp dan Messenger dengan metadata Open Graph.
- Background Music Controller: Pemutar musik latar dengan tombol kontrol mengambang.

## Teknologi yang Digunakan
- HTML5, CSS3, dan Vanilla JavaScript
- Firebase Realtime Database
- Firebase Hosting

## Catatan Keamanan
Kredensial Firebase dan data sensitif pada repository ini telah disamarkan untuk keperluan portofolio publik. Untuk menjalankannya di lingkungan sendiri, masukkan konfigurasi Firebase milik Anda pada file public/script.js lalu deploy menggunakan Firebase CLI (firebase deploy --only hosting).