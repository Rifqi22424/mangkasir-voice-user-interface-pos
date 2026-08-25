# Voice Intent Table

| Intent | Required Slots | Optional Slots | Confirmation | Example |
| --- | --- | --- | --- | --- |
| add_product | product_name | barcode, qty | No | tambah produk Teh Botol 2 |
| edit_quantity | product_name | barcode, qty | No | ubah jumlah Teh Botol jadi 3 |
| change_price | product_name, price | barcode | Yes | ganti harga Teh Botol 5000 |
| delete_product | product_name | barcode | Yes | hapus produk Teh Botol |
| create_customer | name | phone, address | No | buat pelanggan Budi |
| add_walkin | - | - | No | tambah tamu |
| search_customer | name | - | No | cari pelanggan Budi |
| upgrade_walkin | tabName, name | phone, address | No | upgrade tab 1 jadi Budi |
| edit_customer | currentName | name, phone, address | No | edit pelanggan Budi |
| delete_tab | tab_name | customer | Yes | hapus tab Budi |
| change_tx_date | date | - | No | ubah tanggal transaksi hari ini |
| add_discount | percent or nominal | label | No | tambah diskon 10 persen |
| change_payment_method | method | - | No | ganti pembayaran cash |
| clear_cart | - | - | Yes | kosongkan keranjang |
| change_total_payment | amount | - | No | ubah total pembayaran 50000 |
| add_nominal_payment | amount | - | No | tambah pembayaran 20000 |
| print_receipt | - | - | No | cetak struk |
| share_receipt | - | - | No | bagikan struk |
| cancel_transaction | - | reason | Yes | batalkan transaksi karena salah input |
| finish | - | - | No | selesai |
