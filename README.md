# NFA — Liga + Copa (versão Vercel)

Plataforma completa do campeonato de HaxBall NFA: liga todos contra todos (o 1º leva o título da liga), copa com os 4 melhores (configurável para 8), classificação automática, jogos com súmula/MVP, times, jogadores, estatísticas, notícias, regulamento, galeria de campeões e painel administrativo protegido por senha.

Stack: Next.js (App Router, TypeScript) + PostgreSQL com o driver `pg` (SQL direto, schema em `db/schema.sql`). Feito para hospedar na Vercel.

## Passo a passo para colocar no ar

### 1. Criar o banco de dados gratuito
Escolha um:
- **Neon** (neon.tech): crie um projeto Postgres e copie a *connection string*.
- **Supabase** (supabase.com): crie um projeto, vá em Settings → Database e copie a *connection string* (URI).
- **Vercel Postgres / Neon pela Vercel**: na Vercel, aba Storage → Create Database.

Guarde essa URL: ela é o valor de `DATABASE_URL`. Sem banco, o site abre mas **não salva nem compartilha dados** — times, placares e notícias precisam do Postgres.

### 2. Subir o projeto na Vercel
- Descompacte o `.zip`.
- Na Vercel: **Add New → Project**. O jeito mais fácil é subir a pasta para um repositório no GitHub e importar o repositório na Vercel (assim, cada push atualiza o site). Também dá para usar a Vercel CLI (`vercel`) dentro da pasta.
- Framework: a Vercel detecta **Next.js** sozinha. Não mude o comando de build. As tabelas são criadas automaticamente pelo próprio site na primeira consulta ao banco (criação idempotente a partir de `db/schema.sql`), então não há passo manual de migração.

### 3. Configurar as variáveis de ambiente
No projeto da Vercel: **Settings → Environment Variables**. Adicione as 3:

| Variável | O que é |
|---|---|
| `DATABASE_URL` | URL do Postgres do passo 1 |
| `ADMIN_PASSWORD` | Senha do painel Admin (escolha uma senha forte, só sua) |
| `SESSION_SECRET` | Texto longo e aleatório para assinar o login do admin |

Veja o arquivo `.env.example`. **Nunca** coloque a senha real dentro do código ou do zip.

### 4. Deploy
Clique em **Deploy**. Ao abrir o site pela primeira vez, as tabelas são criadas automaticamente no banco. Se mudar alguma variável depois, faça um novo deploy (Deployments → Redeploy).

### 5. Usar
- Abra o site: ele nasce na **Temporada 1**, vazia, sem nenhum dado fictício.
- Vá em **Admin**, entre com a `ADMIN_PASSWORD`.
- Cadastre os times e jogadores, clique em **Gerar jogos da liga**, lance os placares em cada jogo (com súmula de gols/assistências e MVP se quiser).
- A classificação calcula sozinha. O 1º é o campeão da liga; os 4 melhores vão para a copa.
- Quando a liga estiver definida, no Admin clique em **Gerar copa da classificação** (4 ou 8 times, com ou sem 3º lugar). Empate no mata-mata: lance também os pênaltis. O vencedor avança automaticamente.
- Publique comunicados em **Notícias** pelo Admin. Ao fim da temporada, **arquive a temporada** (ela entra na galeria de campeões) e crie a próxima.

Quem visita o site só acompanha. Só quem tem a senha do Admin altera a competição — as alterações são conferidas no servidor.

## Rodar localmente (opcional)

```bash
npm install
cp .env.example .env   # preencha DATABASE_URL, ADMIN_PASSWORD e SESSION_SECRET
npm run db:init        # opcional: cria as tabelas (o site também cria sozinho)
npm run dev            # http://localhost:3000
```

## Observações

- Escudo de time e foto de jogador são por **URL de imagem** (cole o link de uma imagem já hospedada). Sem URL, o site mostra a sigla do time na cor oficial. Não há upload de arquivos porque a Vercel não guarda arquivos enviados sem um storage externo.
- Critérios de desempate da liga: pontos, vitórias, saldo de gols, gols marcados e confronto direto.
- W.O. conta com o placar lançado pelo admin. Jogo adiado fica marcado até ser jogado.
