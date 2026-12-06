-- ============================================================================
-- TAMBITOO: Actualización de imágenes REALES para tus 100 productos
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.
-- Reemplaza las URLs genéricas anteriores con las fotos reales de cada producto.
-- ============================================================================

BEGIN;

-- Sello de oro chiquito -> Margarina SELLO DE ORO Barra 200g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29178565/20062191.jpg?v=638548606696200000' WHERE id = 309 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Sprite 3L -> Gaseosa SPRITE Lima Limón Botella 3L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303700/118819.jpg?v=639264191737630000' WHERE id = 283 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Sprorade 500mL -> Bebida Rehidratante SPORADE Mandarina Botella 500ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29322632/20087939.jpg?v=638593275626370000' WHERE id = 261 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Tampico 3L -> Refresco TAMPICO Citrus Punch Botella 3L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34418154/20629189.jpg?v=639125677070000000' WHERE id = 276 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Volt -> Energizante VOLT Original Botella 300ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36966423/20634478.jpg?v=639313177094930000' WHERE id = 263 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Yogurt gloria 500gr -> Yogurt Battimix GLORIA Fresa con Bolitas de Chocolate Vaso 146g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36336929/20295426.jpg?v=639268160095100000' WHERE id = 257 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Papaya -> Papaya fresca
UPDATE public.productos SET imagen_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/Papaya_-_sliced_and_whole.jpg/640px-Papaya_-_sliced_and_whole.jpg' WHERE id = 224 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ají amarillo -> Ají Amarillo Molido PIKI Doypack 1Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/28473264/20146052.jpg?v=638369327258070000' WHERE id = 239 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Alverjita con cáscara -> Arveja Verde VALLENORTE Bolsa 500g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29562126/20140726.jpg?v=638629344527000000' WHERE id = 240 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Big cola 1L -> Gaseosa COCA COLA GASEOSA sin Azúcar Lata 350ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303365/20462431.jpg?v=639264190276570000' WHERE id = 297 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Camote naranja -> Camote Amarillo Procesado x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/226523/65107.jpg?v=636977898045430000' WHERE id = 231 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Chicha gloria 3L -> Chicha Morada NATURALE Botella 300ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/17782576/20087717.jpg?v=637988259128800000' WHERE id = 277 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cielo 1L -> Agua sin Gas CIELO Sport Botella 1L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36770997/20032267.jpg?v=639295831122100000' WHERE id = 254 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cielo alcalina 650mL -> Agua sin Gas CIELO Alcalina Botella 650ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36302923/20197002.jpg?v=639264188351200000' WHERE id = 250 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cielo naranja 600mL -> Agua Alcalina sin Gas CIELO Botella 350ml Paquete 15un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36771052/20326649.jpg?v=639295831284300000' WHERE id = 252 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cifrut 350 mL -> Bebida CIFRUT Fruit Punch Botella 3L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34362473/20393542.jpg?v=639125061054500000' WHERE id = 275 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Coca kola 3L -> Gaseosa COCA COLA Sabor Original Botella 3L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303687/21130.jpg?v=639264191649930000' WHERE id = 279 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Coca kola1.5L -> Gaseosa COCA COLA Botella 1.5L Pack 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34477815/20571245.jpg?v=639130847512270000' WHERE id = 293 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Del valle caja 1,45 mL -> Néctar FRUGOS DEL VALLE Sabor a Naranja Botella 1L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/27430269/20144003.jpg?v=638288065133370000' WHERE id = 260 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Extasis -> Ready To Drink (RTD) FOUR LOKO Maracuyá Lata 473ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34363266/20422043.jpg?v=639125065914830000' WHERE id = 294 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Gatorade 500mL -> Bebida Rehidratante GATORADE Mandarina Botella 500ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/318890/20021026.jpg?v=637238860648900000' WHERE id = 262 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Guaraná 2L -> Gaseosa GUARANÁ Botella 2L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303695/49731.jpg?v=639264191706900000' WHERE id = 291 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Guaranita -> Gaseosa GUARANÁ Botella 450ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36302876/20171726.jpg?v=639264188179570000' WHERE id = 273 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Hotdog de 3 unidades -> Hot Dog SAN FERNANDO Paquete 200g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29179555/20423073.jpg?v=638549635344530000' WHERE id = 314 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Inka kola -> Pack Gaseosa INCA KOLA Botella 1L x 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/33481497/20326040.jpg?v=639041739341500000' WHERE id = 265 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Inka kola 3L -> Gaseosa INCA KOLA Sabor Original Botella 3L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303684/21186.jpg?v=639264191626770000' WHERE id = 280 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Inka kola de 1L vidrio -> Pack Gaseosa INCA KOLA Botella 1L x 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/33481497/20326040.jpg?v=639041739341500000' WHERE id = 302 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Kion -> Kion x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/518591/59961.jpg?v=637417681832070000' WHERE id = 236 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Lechuga -> Lechuga Americana BELL's Bolsa 300g aprox.
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/266531/29529.jpg?v=637093725173230000' WHERE id = 245 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Loa 1L -> Agua Gasificada LOA Sabor a Manzana Botella 625ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303393/20503662.jpg?v=639264190381170000' WHERE id = 253 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Mais morado -> Maíz Morado x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/169290/60110.jpg?v=635769969454900000' WHERE id = 220 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Mango -> Mango Edward x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/646174/218306.jpg?v=637443514070630000' WHERE id = 216 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Mantequilla gloria grande -> Mantequilla GLORIA Caja 90g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34360389/20258247.jpg?v=639125047272570000' WHERE id = 312 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Manzana  caña -> Manzana Delicia x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332105/63609.jpg?v=639124910328270000' WHERE id = 225 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Mikes -> Ready To Drink (RTD) MIKE'S Hard Lemonade Lata 355ml Paquete 6un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34711601/20394845.jpg?v=639162230795800000' WHERE id = 298 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Negra en lata 355mL -> Cerveza CUSQUEÑA Negra Botella 310ml Paquete 6un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36726866/20253492.jpg?v=639293245953000000' WHERE id = 299 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Olluquito -> Olluco Pack x 250g aprox.
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332152/60356.jpg?v=639124910675070000' WHERE id = 232 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Papa amarilla -> Papa Amarilla Peruanita x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332123/365826.jpg?v=639124910465400000' WHERE id = 226 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pepsi 1L -> Gaseosa PEPSI Cola Botella 1L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303293/20426705.jpg?v=639264190023170000' WHERE id = 296 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pepsi 3L -> Gaseosa PEPSI Botella 3L Paquete 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/33481430/20104289.jpg?v=639041738702530000' WHERE id = 278 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pepsi de 1.5 L -> Pack Gaseosa PEPSI Botella 1.5L Paquete 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29153953/20241176.jpg?v=638538626026400000' WHERE id = 287 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pera -> Pera Importada x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/175198/20083819.jpg?v=635808869866470000' WHERE id = 221 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Plátano bellaco -> Plátano Bellaco x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332101/2502.jpg?v=639124910298170000' WHERE id = 213 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Plátano seda mano -> Plátano de Seda x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/29450552/772631.jpg?v=639167417972170000' WHERE id = 211 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pura vida 650mL -> Agua Mineral SAN MATEO Con Gas Botella 600ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36302686/737791.jpg?v=639264187389770000' WHERE id = 249 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Sal -> Sal Marina EMSAL Cocina Bolsa 1Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34330763/20130447.jpg?v=639124900626000000' WHERE id = 394 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Shampoo amigo -> Shampoo SEDAL Keratina Frasco 340ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36792022/20116726.jpg?v=639298823619830000' WHERE id = 338 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Superfly -> Insecticida Aerosol SAPOLIO Mata Arañas Frasco 360ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/22278039/1130902006.jpg?v=638049614781170000' WHERE id = 375 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Toallitas húmedas 25 unid -> Toallitas Húmedas BABYSEC Super Premium Paquete 240un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/30626718/20426666.jpg?v=638757216475430000' WHERE id = 386 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Trome 4 en 1 -> Detergente Líquido BOLIVAR Cuidado Total 1.9L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303497/20464560.jpg?v=639264190801770000' WHERE id = 336 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Vela alta calidad -> Vela Perfumada MISIONERA Votiva Tipo 24 Blanca
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/28808435/20183508.jpg?v=638449099601630000' WHERE id = 388 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Vino tabernero -> Vino Tinto TABERNERO VITTORIA Reserva Syrah Botella 750ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34710326/20100436.jpg?v=639149962114700000' WHERE id = 376 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Zuko -> Bebida Instantánea en Polvo ZUKO Sabores de mi Tierra Chicha Morada Sobre 15g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/27205685/20020751.jpg?v=638271648628570000' WHERE id = 400 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Papa blanca -> Papa Blanca x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332122/848879.jpg?v=639124910455870000' WHERE id = 227 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Pons crema -> Gel Hidratante POND'S Sandía Pote 110g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36753439/20202311.jpg?v=639294270672970000' WHERE id = 363 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Dento triple acción 80 gr -> Pasta Dental DENTO Triple Acción Tripack Tubo 80g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36522997/20237114.jpg?v=639281930830600000' WHERE id = 392 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Agua grieta 11.5 L -> Agua sin Gas BELL'S Bidón 7L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36771079/20283258.jpg?v=639295831377000000' WHERE id = 248 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ají Paquita grande -> Ají Panca Molido SIBARITA Panquita Doypack 250g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/553755/20082381.jpg?v=637426562896770000' WHERE id = 402 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ajinomen pollo gallina picante -> Sopa instantánea AJINOMEN Pollo y Verduras Bolsa 80g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/1508911/20103172.jpg?v=637547847095130000' WHERE id = 387 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ajos -> Ajo Entero PLAZA VEA x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/32989645/59237.jpg?v=638987291855730000' WHERE id = 234 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Amarillin sobre gigante -> Palillo SIBARITA Bolsa 6un 57g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/384651/20200230.jpg?v=637333138514100000' WHERE id = 401 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ayudin liquido 215ml -> Lavavajilla Líquido AYUDIN Lima Limón 1200ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/30381108/20464134.jpg?v=638721270996070000' WHERE id = 374 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Azúcar -> Azúcar Rubia DULFINA Bolsa 1Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/26947514/20085254.jpg?v=638236224405030000' WHERE id = 328 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Bolivar 320gr -> Detergente en Polvo BOLIVAR Baby Kids Bolsa 1.5Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303162/20423855.jpg?v=639264189348000000' WHERE id = 343 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cepillo kids -> Cepillo Dental COLGATE Smiles Harry Potter Kids +6 Paquete 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36583791/20633183.jpg?v=639286516191300000' WHERE id = 397 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Chorizo -> Chorizo Parrillero BRAEDT Paquete 400g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/27479254/20358129.jpg?v=639243912369700000' WHERE id = 316 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Clorox ropa 640ml -> Ultra Quitamanchas Líquido CLOROX Ropa de Color Doypack 1.2L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34478572/20582711.jpg?v=639130851991930000' WHERE id = 347 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Crecimiento -> Harina de Maíz Amarillo P.A.N. Precocida Bolsa 1Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34331974/20130289.jpg?v=639124909456470000' WHERE id = 322 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Desorante speed stik -> Desodorante Hombre SPEED STICK 24/7 Xtreme Bloc Aerosol 2x91g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/30115374/20200281.jpg?v=638671683057400000' WHERE id = 361 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Espiral zancudo -> Repelente de Espiral para Mosquito
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/27494651/image-b5525548398c41daa2d15110f6069975.jpg?v=638300521202130000' WHERE id = 364 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Faraon -> Arroz Extra Añejo Premium FARAÓN Bolsa 10Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34333994/20147595.jpg?v=639195504398970000' WHERE id = 330 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Fideo macarron 1k -> Fideos DON VITTORIO Spaghetti Bolsa 950g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/35462680/20277768.jpg?v=639207697520670000' WHERE id = 396 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jabón dove rosado azul -> Pack x6 Jabón Dove Karite
UPDATE public.productos SET imagen_url = 'https://wongfood.vteximg.com.br/arquivos/ids/791290/Pack-x6-Jab-n-Dove-Karite-1-351640975.jpg?v=638942565854300000' WHERE id = 353 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jabón jonsons -> Jabón de Tocador JOHNSONS Almendra y Avena Barra 110g Paquete 3un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/30057006/20189564.jpg?v=638824297479470000' WHERE id = 359 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jabón líquido 400ml -> Jabón Líquido AVAL Ritual Relajante Doypack 800ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36583865/20254521.jpg?v=639286516552270000' WHERE id = 399 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jabón neko grande -> Jabón NEKO Antibacterial Avena Paquete 3un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36726969/20464582.jpg?v=639293246361300000' WHERE id = 357 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jabón Palmolive grande -> Jabón Líquido PALMOLIVE Mango Frasco 390ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36966357/20715605.jpg?v=639313176764470000' WHERE id = 358 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Jamonada san Fernando -> Jamonada de Pavita SAN FERNANDO Paquete 85g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332062/20048184.jpg?v=639124910010930000' WHERE id = 317 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Lavavajilla patito 1k -> Lavavajilla líquido SAPOLIO Limón Botella 1250ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34330479/20106123.jpg?v=639124898326800000' WHERE id = 373 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Lavavajilla sapolio 330 gr -> Lavavajilla líquido SAPOLIO Limón Botella 1250ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34330479/20106123.jpg?v=639124898326800000' WHERE id = 371 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Lejía sapolio 770g -> Lejía SAPOLIO Original Botella 4.5Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36727082/20716409.jpg?v=639293246814700000' WHERE id = 348 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Maíz partido -> Maíz Mote Precocido GUVA Bolsa 500g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/25665630/20257363.jpg?v=638103757609930000' WHERE id = 320 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Michican -> Alimento Húmedo para Perro RICOCAN Adulto Sabor Cordero Lata 330g
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36858601/20189058.jpg?v=639304383271070000' WHERE id = 326 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Nosotras nocturna -> Pack Toallas Higiénicas NOSOTRAS Buenas Noches Nocturna Natural Paquete 30un x 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34269940/K0000015292.jpg?v=639118762860930000' WHERE id = 332 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Nosotras rapigel invisible -> Pack Toallas Higiénicas NOSOTRAS Buenas Noches Nocturna Natural Paquete 30un x 2un
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34269940/K0000015292.jpg?v=639118762860930000' WHERE id = 333 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Opa ultral 730gr -> Detergente OPAL Antibacterial Bolsa 2.4kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303442/20464700.jpg?v=639264190597970000' WHERE id = 341 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Patito limón y rosado -> Detergente PATITO Bicarbonato Floral Bolsa 5.5kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36771105/20472178.jpg?v=639295831520430000' WHERE id = 337 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Poeta 275 ml -> Limpiador POETT Frescura de Lavanda Botella 4.5L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/30054078/20464568.jpg?v=638665399468500000' WHERE id = 380 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Quitasarro -> Limpiador de Inodoro FROSCH Limón Botella 750 ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/538580/20183839.jpg?v=637422246532430000' WHERE id = 349 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Ron Cartavio chiquito -> Ron CARTAVIO Black Botella 1.2L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36523564/20715951.jpg?v=639282118705770000' WHERE id = 379 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Beterraga atado -> Beterraga en Atado x 4 und.
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332158/180160.jpg?v=639124910715430000' WHERE id = 246 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Betún -> Betún Pasta Negro SANTIAGO Pote 90ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/13233421/20281737.jpg?v=637919811433330000' WHERE id = 365 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Bio -> Jugo BIO AMAYU Sabor Aguaymanto Botella 300ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/35642199/20237575.jpg?v=639219867367830000' WHERE id = 270 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Bolivar 730gr -> Detergente en Polvo BOLIVAR Baby Kids Bolsa 1.5Kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303162/20423855.jpg?v=639264189348000000' WHERE id = 340 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Camote morado -> Camote Morado x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332127/59640.jpg?v=639124910496600000' WHERE id = 230 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cebolla -> Cebolla Roja x kg
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/34332132/844123.jpg?v=639124910536430000' WHERE id = 237 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cepillo adulto colgate -> Cepillo de Dientes Colgate Extra Clean 3un
UPDATE public.productos SET imagen_url = 'https://wongfood.vteximg.com.br/arquivos/ids/836566/Cepillo-de-Dientes-Colgate-Extra-Clean-Medio-3un-1-222731.jpg?v=639171418887400000' WHERE id = 398 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Choclo -> Choclo Entero x und.
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/173637/993908.jpg?v=635785255623570000' WHERE id = 247 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cielo 3L -> Agua de Mesa CIELO Sin Gas Botella 2.5L
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303612/1046239002.jpg?v=639264191279200000' WHERE id = 284 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';
-- Cielo 625mL -> Agua de mesa CIELO Con gas Botella 625ml
UPDATE public.productos SET imagen_url = 'https://plazavea.vteximg.com.br/arquivos/ids/36303589/1005652002.jpg?v=639264191153830000' WHERE id = 255 AND owner_id = '34d330b3-3f60-4648-9a4a-243f5b02a9e5';

COMMIT;
