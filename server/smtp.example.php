<?php
// "Sifremi unuttum" kodlarini Gmail uzerinden gondermek icin.
// Bu dosyayi smtp.php olarak kaydet. smtp.php ASLA git'e eklenmez.
//
// smtp_pass = Gmail'in NORMAL sifresi DEGIL, "Uygulama sifresi" (16 harf):
//   1) myaccount.google.com > Guvenlik > 2 Adimli Dogrulama'yi ac
//   2) myaccount.google.com/apppasswords > ad: JARVIS > Olustur
//   3) Verilen 16 harfi asagiya yaz (bosluklar onemli degil)
return [
    'smtp_host'  => 'smtp.gmail.com',
    'smtp_port'  => 465,          // 465 = ssl, 587 = tls
    'smtp_user'  => 'BURAYA_GMAIL_ADRESIN@gmail.com',
    'smtp_pass'  => 'BURAYA_UYGULAMA_SIFRESI',
    'from_name'  => 'JARVIS',
];
