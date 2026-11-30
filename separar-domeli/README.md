# Separar o domeli num projeto Supabase próprio

Hoje o domeli divide o projeto **NexusConsulting** (`imbpwknjiumqerppztia`) com o NexusConsulting.
Este kit copia **só o domeli** para um projeto novo e **não altera nada** no projeto atual.

## O que é do domeli (levantado no banco em 30/11/2026)

| Item | Quantidade | Como vai para o projeto novo |
|---|---|---|
| Migrações `myhome_*` | 56 | Reaplicadas na mesma ordem: recriam tabelas, funções, views, RLS, gatilho de cadastro (`myhome_on_auth_user_created`), bucket e políticas do Storage, realtime e agendamentos |
| Tabelas `public.myhome_*` | 115 | Dados copiados; dados de exemplo das migrações são substituídos pelos reais |
| Usuários do domeli | 1 (crosjunior@gmail.com: membro de família e admin do domeli) | `auth.users` + `auth.identities` com a senha criptografada: entra com a mesma senha |
| Edge Functions `myhome-*` | 10 | Baixadas e publicadas com `verify_jwt` desligado, como hoje |
| Secrets das Edge Functions | nomes extraídos do código | **Valores precisam ser informados por você** (o Supabase não os devolve) |
| Vault | `myhome_purge_token`, `myhome_data_key` | Recriados com os **mesmos valores**: `myhome_data_key` é a chave dos dados criptografados |
| Agendamentos (pg_cron) | 12 `myhome_*` | Vêm nas migrações, já com o endereço do projeto novo |
| Storage | bucket `myhome-files` (0 arquivos hoje) | Criado pelas migrações |
| Realtime | 4 tabelas (listas, itens, tarefas, checklist) | Vem nas migrações |

Ficam fora: tabelas do NexusConsulting e os perfis `myhome_profiles` criados automaticamente para usuários que só usam o NexusConsulting (Camila, Gabriella e carlos@conexaoagil.com.br).

## Jeito mais fácil: tudo online, sem instalar nada (GitHub Codespaces)
1. Abra **https://codespaces.new/crosjunior/NexusConsulting** e clique em **Create codespace** (abre um VS Code no navegador; a cota gratuita do GitHub cobre este uso).
2. Aguarde 2–3 minutos: o ambiente instala sozinho psql 17, Supabase CLI e jq e abre o `config.env` para você preencher.
3. No terminal do Codespace (menu ☰ → Terminal → New Terminal), siga o **Passo a passo** abaixo.
4. Ao terminar, apague o Codespace (github.com/codespaces → Delete): ele guarda o `config.env` e o `export/`.

## Ou no seu computador
psql 17, Supabase CLI (Windows: `scoop install supabase`; Mac: `brew install supabase/tap/supabase`) e jq. No Windows, use Git Bash ou WSL. Não precisa de Docker.

Nos dois casos: projeto Supabase **novo e vazio** na outra conta, a senha do banco dos dois projetos e um token pessoal (https://supabase.com/dashboard/account/tokens).

## Passo a passo
```bash
cd separar-domeli
[ -f config.env ] || cp config.env.example config.env   # depois preencha refs, connection strings e token
bash 1_exportar_domeli.sh               # só lê o projeto atual; gera ./export
# preencha export/secrets/edge_secrets.env.template → salve como export/secrets/edge_secrets.env
bash 2_importar_domeli.sh               # monta o projeto novo
psql "$OLD_DB_URL" -f 3_conferir_domeli.sql   # compare com o resultado do novo
```

## Depois da importação
1. **App domeli:** troque a URL e a chave publishable do Supabase pelas do projeto novo e publique.
2. **Authentication → URL Configuration** do projeto novo: Site URL e Redirect URLs do domeli; configure SMTP/templates se usar.
3. **Integrações externas** que chamam as funções pelo endereço antigo (webhooks do WhatsApp/Evolution, Instagram, push): atualize para `https://NOVO_REF.supabase.co/functions/v1/...`.
4. Teste login, família, despensa, agenda, notificações e um envio de e-mail/WhatsApp.
5. **Só depois de validar**, remova o domeli do projeto atual: posso preparar o script de remoção (tabelas, funções, agendamentos, funções `myhome-*`, Vault e o gatilho em `auth.users`) quando você confirmar.

## Segurança
`config.env` e `export/` contêm senha do banco, valores do Vault e dados pessoais (LGPD). Não envie para o Git (já estão no `.gitignore`), guarde em local seguro e apague ao terminar.
