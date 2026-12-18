#!/bin/sh
# Gera o index.html (app single-file) a partir dos fontes em src/
cd "$(dirname "$0")/src" && cat hub3_h.html p2_data.js hub_d1.js hub_seed.js hub_img.js hub3_a1.js hub_a2.js hub3_a3.js hub3_shell.js hub3_a4_body.js stu_core.js stu_v1.js stu_v2.js stu_v3.js stu_sb.js stu_exemplo.js stu_import.js stu_handlers.js stu_publico.js stu_auth.js stu_plataforma.js stu_dados.js stu_ajuda.js stu_db.js stu_guia.js stu_trilhas.js stu_ux.js stu_guias.js stu_jornada.js stu_acesso_prof.js stu_boot.js > ../index.html
