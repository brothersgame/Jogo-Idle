# Assets binários pendentes de envio

O código deste commit já carrega estes ficheiros de `public/assets/…`
(com fallback: rig 3D, VFX genérico e mapa sem props enquanto faltarem).
Não entraram neste commit porque a via de envio usada (conector GitHub,
`push_files`) só aceita ficheiros de texto UTF-8 — imagens binárias são
recusadas. As texturas de terreno e artes de design já estavam no repo
(commit 44dabd6) e continuam a ser usadas.

Para completar: copiar cada ficheiro para o caminho indicado e commitar.

## public/assets/sprites/ — sprites 2.5D das 6 classes (3x3 idle/walk/attack)

- `public/assets/sprites/archer.png` (677183 bytes, sha256 `ff9615ae78e343116d0e9929bc2794107406b5c6e47ccac6e6593e8ef434adde`)
- `public/assets/sprites/assassin.png` (801894 bytes, sha256 `0a94d31526bdc2340637741266d5718bd91531b9e9d7ca197d981b18aaea6dfe`)
- `public/assets/sprites/mage.png` (724294 bytes, sha256 `9c3764f5c18ebcdec9399d7a434b802647ba46bd321dcd35a53bee532d9e46bd`)
- `public/assets/sprites/paladin.png` (787708 bytes, sha256 `225a145a3e031f4e87f954831de035a520f7a081fb9fa42449991711232b13d1`)
- `public/assets/sprites/summoner.png` (754587 bytes, sha256 `509f455615e75cd07ed72576ed0ea99b08f2aeda2c0f152338d2a7702e1c6bbd`)
- `public/assets/sprites/warrior.png` (853309 bytes, sha256 `0c758004c39a9180461c7998021740426157bd2c2cef4dc52c66ee7ee80cbb96`)

## public/assets/effects/ — folhas VFX flipbook das 6 classes (6 frames x 4 linhas)

- `public/assets/effects/archer.png` (752783 bytes, sha256 `7799a54ee90c4ec7a77b5e95bc8f95b416838e3534a0108e4947a41e4cbd9496`)
- `public/assets/effects/assassin.png` (658127 bytes, sha256 `eb59f30c0ef16575cb8b31271ea39ea4cdde14e918f6adb8b26bc909523f5f81`)
- `public/assets/effects/mage.png` (939961 bytes, sha256 `33cc7f6683723c961fc8420247552bf162b9be6a17d395b5f2d2728819d22519`)
- `public/assets/effects/paladin.png` (1074328 bytes, sha256 `8319f12af32e712a737e8cb113e47c5c6f5a665e456248fff0037d006fa76334`)
- `public/assets/effects/summoner.png` (708815 bytes, sha256 `6dbd6bc249ecb01dafac2544ec337a1c5014b4cb0e63375c5fd18cab0adb92db`)
- `public/assets/effects/warrior.png` (785851 bytes, sha256 `ab8522725733c3b690f0e87fc6c1f760eb6f2d8e906c391230d579f2ad72d659`)

## public/assets/icons/ — retratos 128x128 das 6 classes

- `public/assets/icons/class_archer.png` (32615 bytes, sha256 `a7c182bb8a1d8a29e108cb89ae060044711d1ad1ffff802ed1de2d436cffe05e`)
- `public/assets/icons/class_assassin.png` (30368 bytes, sha256 `ba4332b89a02eb1fdc137442911bc000081756981b870f5b07024f5a294c362d`)
- `public/assets/icons/class_mage.png` (32430 bytes, sha256 `43a4a599f99ddf45f2621d1ae8b746456d453ad94c70123bb9dcaeaa1b8f502a`)
- `public/assets/icons/class_paladin.png` (23959 bytes, sha256 `0a21d77de2b00ae063ca8e5417e54d2b1a15c515b3f51131b6104715994a7dd1`)
- `public/assets/icons/class_summoner.png` (34262 bytes, sha256 `62fa5a3f3ce1308ab49944706cefb73b3d8e97d6841c4a5c1ecb18e6af04099b`)
- `public/assets/icons/class_warrior.png` (27350 bytes, sha256 `f8831b9be208de343d9bbf997994bf5a05c14cb4be6e82a7ea79f44f65dc3bc5`)

## public/assets/props/ — props billboard do Bosque Crepuscular

- `public/assets/props/forest_bush.png` (102315 bytes, sha256 `5268c6aef136752046474db5b0843c95f86b242101f777ab97d2be86a87114fc`)
- `public/assets/props/forest_dead_lean.png` (136006 bytes, sha256 `5cbb4ac5de11d21b341a151388f65d17aca76874e59313fbc1ec060f74b70375`)
- `public/assets/props/forest_dead_tree.png` (118301 bytes, sha256 `f622b4ad6a2042943ab5939b2fa3196da8104c761a671083b90c1f4a26dc66ce`)
- `public/assets/props/forest_log.png` (98906 bytes, sha256 `d7da1afb9b56e9cca36f5ad8bdb282a786ecce5bc255ad15abba2b6b4917be21`)
- `public/assets/props/forest_rock_roots.png` (145442 bytes, sha256 `7993b633f8fb761b912a9565114296fc67fb9129ff2b92ca0910fea516711a6a`)
- `public/assets/props/forest_roots_a.png` (42822 bytes, sha256 `ad6fb7bf35ab83fef37145b524975820bc8675455ac18157bdd50b614f9a4edd`)
- `public/assets/props/forest_roots_b.png` (30302 bytes, sha256 `29390616ffc92be9ba6c4df8f01a802c7073102998896614f71baa206f892681`)
- `public/assets/props/forest_roots_c.png` (16654 bytes, sha256 `56670eb2df5b435177f877384bfedb7cf17c8f8d34be8dd76fd52c970970e8c8`)
- `public/assets/props/forest_roots_mound.png` (86561 bytes, sha256 `55e120c735938a8d15ed3621c2b6fa6faa608284f90aa4a95e16121dea39d939`)
- `public/assets/props/forest_stones.png` (104765 bytes, sha256 `b457ff8359760f11789797ec125c60a30dc1f31661d0eefe26a03afc103bd9f2`)
- `public/assets/props/forest_stump.png` (93226 bytes, sha256 `aeb057ce18bd95348ff6e61b3913265d5cb6f5436f8a6364e00c608396d16473`)
- `public/assets/props/forest_tree_big.png` (295263 bytes, sha256 `0e996d2eefe73794ad7595a97ff9688d88f92e887ad7a1667d95a5ebb3f0bbf0`)
- `public/assets/props/forest_tree_mid.png` (191810 bytes, sha256 `5406b8ce6e966a66e3f2560bfc00b217504662c5d61b9a48d28ec461329568c7`)
- `public/assets/props/forest_tree_small.png` (123657 bytes, sha256 `58df9bc893dc912e368ad5bd576efbcc85f6013fb3652c80ec17672a3801ce80`)

## public/assets/refs/ — folhas de referência originais (não importadas pelo jogo)

- `public/assets/refs/Gemini_Generated_Image (3).jpeg` (520963 bytes, sha256 `3bee25285f19c6b642d06b5a3283d169f89ca4c8f9fa5b2f41d140028bd625af`)
- `public/assets/refs/Gemini_Generated_Image (4).jpeg` (547727 bytes, sha256 `cfa2018ed3832cf6bdeb5110d9daeed19091237416335b43e0cd2735fb5a23f5`)
- `public/assets/refs/Gemini_Generated_Image.jpeg` (453882 bytes, sha256 `4e6f70c56eafe5bbd06ce1614b8dfe819d7b657e9e3133427331a2ff020482e8`)
- `public/assets/refs/Gemini_Generated_Image_2eaf21430cd30eb2.jpeg` (1699689 bytes, sha256 `4161d9804124b6b0359858f47583753d76e0ba01a0fc9cdaeca3e1d1973858c0`)
- `public/assets/refs/Gemini_Generated_Image_334455edd95d5538 (1).jpeg` (349848 bytes, sha256 `e2777970ed6d9637899cd20261bfef8f76bfdcd9698b3dcc655fe7bc65de6246`)
- `public/assets/refs/Gemini_Generated_Image_428aa61d7d90592b.jpeg` (323758 bytes, sha256 `0996aebeccac0fbdd72d823f68533ebe0a60f373434ca22410f367f2773f6b01`)
- `public/assets/refs/Gemini_Generated_Image_cf615288b0b77a29 (1).jpeg` (1641322 bytes, sha256 `553cf20c7927e272ad441654e1a12e7fddbb3590a196b90bc9920c9c4637d1b2`)
- `public/assets/refs/media-generation-create-a-new-character-sprite-0-b8eee6f6-a72a-4c29-8ad5-01d16040abdb.webp` (334664 bytes, sha256 `a79f83bfeb6109dee8c28a87d0414f60c83138d367a599b7f4781bf4bd7c7519`)
- `public/assets/refs/media-generation-create-a-new-skill-effects-spr-0-a6d11537-cb0c-4a50-923c-ecc3ca014935.webp` (486432 bytes, sha256 `59b9cb785616ad18b13306cc0d25c421af99c34029d13e80be6ace6389b1abcb`)
- `public/assets/refs/media-generation-isometric-game-map-ground-refe-0-3dad12f9-a55d-42bb-92fc-78e8f03ab640.webp` (544718 bytes, sha256 `e6f5dd46775d07fb07ceae700e224939062066cd60d8fb1b744e2ab2c1573895`)
- `public/assets/refs/watermarked_img_4594219202945022867.png` (2875139 bytes, sha256 `1524251118b841868b49905393ffb4a979176bb16ce4bda01997e39ee5f07e18`)
