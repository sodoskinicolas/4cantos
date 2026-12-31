# 4Cantos · Painel

Painel de gestão dos apartamentos: baixa de aluguéis e despesas, DRE por apartamento
e consolidado, e fluxo de caixa. Site estático (um único `index.html`), hospedado no
Render, com banco e login no Supabase.

## 1. Banco (Supabase)

O banco fica no projeto **suporte-corretor** (`bqfsxpjpdduvjvrwmkqb`, plano Pro, não pausa),
no esquema próprio `quatrocantos`, o único exposto na Data API. O SQL está em
`supabase/migrations/` (já aplicado):

- `quatrocantos.painel`: uma linha por usuário com todo o painel em `jsonb`; RLS deixa cada
  usuário logado ler e gravar só a própria linha; o site público (anon) não lê nada.
- `quatrocantos.pix` e `quatrocantos.leitor`: avisos de Pix lidos do e-mail e o resumo (sha-256) da chave do leitor.
  O anon só alcança a função `pix_receber(chave, itens)`, que não grava nada sem a chave certa; nenhuma tabela é dele.
- `quatrocantos.lancamentos` (view): abre o painel em linhas (apartamento, quarto/custo,
  morador, mês, valor, pago, valor baixado) para consultas em SQL.

Em **Project Settings → Data API**, a Data API fica ligada só com o esquema `quatrocantos`
em *Exposed schemas* (o `public` do suporte-corretor fica fora da API).

O projeto grátis antigo (`rktijrigwvkllofvwhqc`) foi pausado pelo Supabase em 10/11/2026 e
pode ser reativado no painel do Supabase até 08/02/2027, se for preciso recuperar algo dele.

A função `zapsign` (pasta `supabase/functions/zapsign`) precisa do segredo `ZAPSIGN_TOKEN`
no projeto (Edge Functions → Secrets). `ZAPSIGN_EMAILS` limita quem pode usar.

## 2. Site (Render + GitHub)

1. Suba esta pasta para um repositório no GitHub.
2. No Render: **New → Static Site** → conecte o repositório.
   - *Build Command*: `sh publicar.sh`
   - *Publish Directory*: `site`

   O `publicar.sh` copia para `site/` só os arquivos do app; com `.` no lugar de `site`, o Render põe no ar também
   README, testes, `leitor/` e `supabase/`. O serviço foi criado à mão: o `render.yaml` só registra a configuração.
3. Deploy. Cada `git push` na branch principal republica sozinho.

## 3. Primeiro acesso

Ao abrir o link do Render, o painel pede e-mail e senha — use
*Criar conta com este e-mail* na primeira vez. Entre primeiro **no aparelho que tem os
dados mais recentes**: com a nuvem vazia, o painel envia para ela o que está salvo nesse
aparelho. A partir daí, celular e computador
mostram os mesmos lançamentos, com sincronização em tempo real.

No celular, use *Adicionar à tela de início* para o painel abrir como aplicativo.

A tela se adapta à largura (fim do `visual.css`): até 759 px é uma coluna, com a barra embaixo; de 760 a 1023 px são duas colunas;
a partir de 1024 px o menu fica fixo na lateral e o mês e o caixa ficam presos no alto; a partir de 1280 px o contrato aparece ao lado da folha.

## Estrutura

| Arquivo | Função |
|---|---|
| `index.html` | O painel inteiro: interface, cálculos e sincronização |
| `visual.css`, `fundo*.webp` | O visual (vidro sobre a cidade ao entardecer), por cima do estilo do `index.html` |
| `contrato.js` | Aba **Contrato**: lê os documentos do morador, preenche o contrato padrão de sublocação e gera Word/PDF |
| `pix.js` | Cartão **Pix por e-mail** da aba Lançar: decide onde cada Pix dá baixa |
| `leitor/` | Leitor do Gmail (Google Apps Script) que manda os avisos de Pix para o banco |
| `testes/` | `node testes/pix.test.js` (regras e leitura dos e-mails) e `node testes/tela.test.js` (a página num Chrome sem janela, com nuvem falsa) |
| `supabase/migrations/` | Esquema `quatrocantos`: tabelas `painel`, `pix` e `leitor`, view `lancamentos`, RLS e realtime |
| `publicar.sh` | Monta a pasta `site/`, só com os arquivos que vão ao ar |
| `render.yaml` | Configuração do site estático no Render |
| `manifest.json`, `icon-*.png` | Ícone e comportamento de app no celular |

## Anos (virada de 2026 para 2027)

O painel abre no ano e no mês de hoje; as setas andam de mês em mês e tocar no nome do mês abre a escolha de mês e ano (2026 continua consultável;
em dezembro já aparece o ano seguinte). Apartamentos, quartos e categorias de despesa são um cadastro
só, que vale para todos os anos; os valores ficam por ano em cada quarto/despesa:

- 2026 em `meses` (`{JAN..DEZ}`), como sempre foi;
- os outros anos em `anos` (`{"2025": {JAN..DEZ}, "2027": {JAN..DEZ}}`). A lista de anos começa no primeiro com
  lançamento; o item com histórico antes de 2026 precisa de `ini`;
- `ini` / `ate`: primeiro / último ano em que o item aparece;
- `fim`: último mês em que o item aparece, contado desde jan/2026 (10 = nov/2026). Excluir um apartamento,
  quarto ou despesa vale do mês escolhido em diante: os meses anteriores continuam em todas as abas, e os
  valores de depois ficam guardados sem contar. Para desfazer num apartamento: abra um mês em que ele ainda
  aparece, ✎ editar, *trazer de volta*. Só o que não tem nenhum lançamento antes daquele mês é apagado de vez;
- morador por período (`hist[].m`): mês contado desde jan/2026 (12 = jan/2027, -1 = dez/2025).

Um aparelho com a versão antiga aberta continua lendo e gravando só 2026 e não apaga `anos` (ele altera
o documento no lugar). Só perde 2027 se restaurar um backup antigo nele ou excluir um quarto/despesa por ele:
recarregue a página para pegar a versão nova. A view `quatrocantos.lancamentos` com todos os anos está em
`supabase/migrations/20261216_quatrocantos_lancamentos_por_ano.sql` (aplicar depois do esquema próprio).
A `20261226b_quatrocantos_excluir_do_mes_em_diante.sql` faz a view respeitar o `fim`,
e a `20261227_quatrocantos_anos_anteriores.sql` inclui os anos antes de 2026.

## Baixa pelos e-mails de Pix

Um script no Gmail do dono (`leitor/Codigo.gs`, a cada 5 minutos, até 40 e-mails por vez, só leitura) lê os avisos de Pix da XP e as
faturas da Copel e manda nome, valor e data para `quatrocantos.pix`. Quem dá a baixa é o painel, quando está aberto
ou é aberto (o painel continua com um só escritor):

- **baixa sozinho** quando há um só destino possível: nome do morador + valor do aluguel, com o mês anterior em dia;
  conta de luz pela fatura da Copel (número do apartamento + valor exato); despesa que já foi escolhida antes para aquele nome;
- **já estava baixado à mão** com o mesmo valor: só liga o Pix à linha, sem mudar nada;
- **para conferir** quando há dúvida (valor diferente, dois quartos possíveis, nome desconhecido com valor de aluguel).
  A escolha feita uma vez vale para os próximos Pix do mesmo nome, enquanto o morador do quarto for o mesmo;
- **outros Pix**: sem relação com os apartamentos; ficam recolhidos.
  Empresa que cobra também de outros endereços (já descartada alguma vez): a fatura da Copel ou o valor repetido dizem
  de qual apartamento é; valor novo pergunta, só enquanto faltar pagar conta daquele nome no mês.

Tirar a baixa pela etiqueta devolve o Pix à lista de conferir. Pagamento por boleto não gera aviso da XP: continua à mão.
Aviso da XP só vale se o Gmail confirmou o remetente (DMARC), para um e-mail falso não dar baixa em aluguel.

Para instalar: aba Lançar → *Dar baixa pelos e-mails de Pix*, no computador. O 4Cantos gera uma chave no próprio navegador,
põe no código a copiar e guarda no banco só o resumo dela. *Instalar de novo* cancela a chave anterior.

## Aba Contrato

Gera o contrato de sublocação de quarto a partir das fotos/PDFs dos documentos do morador.
A leitura automática usa a API do Claude: na própria aba, toque em *Configurar leitura
automática* e cole uma chave da Anthropic. A chave fica só no aparelho (localStorage), não
vai para o Supabase. Sem chave, os dados são digitados à mão. O endereço do prédio é digitado
uma vez na etapa 3 e fica no painel (`ap.endereco`); outro apto do mesmo prédio ("92 - Edifício Sul") aproveita o do
primeiro. *Registrar morador no quarto* põe o nome no quarto a partir do mês de referência e lança o aluguel
previsto nos meses vazios até dezembro daquele ano (2026, 2027…).

**Seus dados (sublocador)**: nome, CPF, nascimento, RG e endereço do dono são preenchidos uma vez no começo da aba e
entram no contrato, no autor do Word e na ZapSign. Sem eles o contrato não é gerado. Ficam dentro de cada apartamento do
painel (`ap.sublocador`), e não ao lado de `aps` e `viab`: a versão antiga do app grava só `{aps, viab}` e apagaria um campo
novo ali, mas preserva o que não conhece dentro do apartamento. Restaurar um backup antigo mantém os dados já preenchidos.
O repositório e o site são públicos: esses dados nunca voltam para o código, nem para teste ou commit.

## Dados

Cada usuário tem uma linha na tabela `quatrocantos.painel`, com todo o histórico num campo `jsonb`.
As políticas de RLS garantem que só o dono lê e grava a própria linha. O painel mantém
uma cópia local, então continua funcionando sem internet e sincroniza ao reconectar.
**Fazer backup**, nos três pontinhos do alto, exporta tudo num arquivo `.json`.

O repositório é público: nome de morador e valor de verdade nunca entram em código, teste ou commit. O `SEED` do
`index.html` (o que aparece num aparelho novo, antes de entrar) é inventado; o exemplo antigo é reconhecido só pelo
resumo (`SEED_ANTIGO`).
