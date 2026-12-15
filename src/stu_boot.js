/* ---------- inicialização ---------- */
sbInit();
authInit();
if (S.ultProc !== iso(HOJE)){ processarNotificacoes(false); save(); }
try { if (!EXIGE_LOGIN && !/^pub-/.test(rota())){ const v = alertasValidade(0).length; if (v) setTimeout(()=>toast(`${v} controle(s) de conformidade vencido(s) — veja Conformidade`), 1200); } } catch(e){}
render();
</script>
</body>
</html>
