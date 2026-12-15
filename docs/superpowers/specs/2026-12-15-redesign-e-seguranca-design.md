# Redesign e segurança: decisões e estado atual

Data: 15/12/2026. Para quem for continuar o projeto. Explica o que mudou, por que mudou e o que falta.

## 1. Objetivo do redesign

O app é para todos os alunos, com cuidado especial para quem é neurodivergente. Duas ideias guiam as telas:

- **Teoria da Carga Cognitiva:** tirar esforço que não ensina nada (listas longas, avisos demais, várias ações com o mesmo peso) e deixar a energia para o conteúdo.
- **Contra o *cognitive offloading*:** o aluno tenta lembrar antes de ver a resposta. O app organiza a revisão, mas não responde por ele.

Regras que valem para toda tela nova:

1. Só uma ação em destaque por tela.
2. Nada de dado inventado. Sem dado, a tela explica por que está vazia e oferece uma saída.
3. Sem culpa: nada de sequência perdida, contagem regressiva ou texto de cobrança.
4. Alvos de toque de pelo menos 44 px. Cor nunca é o único sinal.

## 2. Etapas

| Etapa | Conteúdo | Estado |
|---|---|---|
| 1 | Logo, nome, paleta, fontes, temas claro e escuro | Feita |
| 2 | Barra com 4 abas, telas Hoje e Revisar | Feita |
| 3 | Quizzes de 3, 5 ou 10 perguntas, certeza declarada, resposta comentada, novo fim de quiz | Feita |
| 4 | Conta com "Controle de dados", ranking opcional, avisos, "Meu jeito de aprender" | Feita (precisa de um build novo) |

## 3. Identidade e tema

- Nome do app: **Plataforma EdTech**. O `slug`, o `scheme` e o pacote Android (`br.edu.ucsal.busu`) não mudaram de propósito: o login do Google depende do pacote.
- As cores são variáveis em `apps/native/global.css`, uma lista para cada tema. Não use valor de cor direto em componente.
- Ícones vêm de `@/components/atoms/icons`, que recebe o nome da cor do tema (`accent`, `muted`...). Ícone novo entra nesse arquivo.
- O tema escolhido fica em `state/theme.ts`. É do aparelho, então continua depois de sair da conta.

## 4. Navegação

- Abas: **Hoje** (inicial), **Aulas**, **Revisar**, **Notas**.
- Avisos e Perfil ficam no topo de cada aba (`ScreenHeader`) e abrem como telas com botão de voltar.
- O login leva para Hoje. Ele já sincroniza o Classroom; as abas só sincronizam se isso ainda não aconteceu (`ensureClassroomSyncedAtomAction`).
- O resultado do quiz substitui a tela do quiz. Por isso "Voltar" leva à tela que abriu o quiz.
- O número no sino conta avisos mais novos que o último visto neste aparelho (`state/notices.ts`).

## 5. Hoje e Revisar

As duas telas usam a rota `review.overview` (exige login, só lê). O cálculo está em `apps/server/src/services/review.service.ts`, é feito na hora a partir de `quiz_attempts` e **não criou tabela nem migração**.

Quando uma aula volta:

- Intervalos de 1, 3, 7, 14 e 30 dias.
- 80% ou mais de acertos: passa para o próximo intervalo. Acerto marcado como "Chutei" não entra nessa conta.
- De 50% a 79%: repete o intervalo.
- Menos de 50%: volta para 1 dia.
- Refazer antes da data com 50% ou mais não muda a data. O que fixa é o espaçamento, não a repetição no mesmo dia.
- O dia vira à meia-noite de Salvador (UTC-3), seja qual for o fuso do servidor.

Aula sem nenhum quiz feito só é sugerida se for do semestre mais recente do aluno e tiver material. Com a leitura de PDFs ligada, precisa de ao menos um PDF já lido, senão o quiz não seria gerado.

Quantidade sugerida: em Hoje depende da energia (Baixa 1, Média 2, Alta 3) e em Revisar vai até 3. As duas descontam o que já foi feito no dia. A energia fica só na memória do app; não é salva nem enviada ao servidor.

### Quiz

- O aluno escolhe 3 (rápido), 5 (padrão) ou 10 (completo) perguntas (`QUIZ_QUESTION_COUNTS`). Sem escolha são 5, ou 3 para quem ativou "Um quiz por vez". São decisões de design: nenhum estudo levantado aponta um número ideal.
- Antes de conferir, o aluno diz a certeza: "Chutei", "Acho que sim" ou "Tenho certeza". Isso treina a perceber o que sabe de fato.
- Depois de conferir, vê a resposta, o porquê e o trecho do material. Quem trava pode ver a resposta; a pergunta conta como não respondida.
- A certeza vai em `quiz_attempts.answersJson`, no campo opcional `certainty` (`chute`, `acho`, `certeza`). Não precisou de migração, e tentativas antigas continuam valendo.
- Assuntos a rever, em ordem: errados com certeza, outros erros, acertos no chute.
- Se o envio falhar, as respostas ficam na tela e dá para tentar de novo.
- No fim, a barra da logo se fecha, "Parar por aqui" é a ação principal e outro quiz é só convite (até 3 por dia). Não há mais "Refazer quiz": repetir logo depois de ver o gabarito não fixa.

### Dias da aula

- A coluna `class_sessions.weekdays` (0 = domingo a 6 = sábado) é nova, da migração **0009**. Vazia quer dizer "não informado".
- A API do Classroom não traz dia nem horário. Os dias vêm do texto da turma, se o professor escreveu algo como "Seg e Qua 19:00 - 20:40", ou de "Editar horário" na aula. A sincronização não passa por cima do que foi informado no app.
- "Próxima aula" só aparece quando há dias marcados, e só olha o semestre mais novo.

### Conta ("Você")

- **Controle de dados** é uma janela só: ver o que o app lê, baixar os dados, apagar respostas e excluir a conta. Cada exclusão mostra o que some e o que fica.
- Apagar respostas é por aula ou de todas (`account.deleteQuizAnswers`). Os quizzes continuam; as tentativas somem, e com elas as datas de revisão e a contagem no ranking.
- Baixar dados gera um JSON (`account.exportData`). A cópia no cache do app é apagada ao sair da conta.

### Ranking

- Começa desligado nos dois sentidos: aparecer (guardado no servidor, tabela `ranking_preferences`) e ver (guardado no aparelho).
- Conta quizzes diferentes terminados de segunda a domingo, até 3 por dia. Acertos e velocidade ficam de fora, para não premiar pressa nem quem já sabe.
- O apelido é sorteado pelo servidor. Texto livre abriria espaço para ofensa.

### Avisos no celular

- São locais: o app agenda no próprio aparelho e não há servidor de push. O plano cobre 14 dias e é refeito quando o app abre ou algo muda (`features/avisos-config/plan.ts`).
- Aula: 30 minutos antes, só para aula com dias marcados. Revisão: um aviso só; se o aluno não abrir o app, não há outro.
- Entrega de atividade: um aviso na véspera (ou no próprio dia, se ela apareceu em cima da hora), só para o que não foi entregue.

### Prazos

- O prazo e a entrega vêm do Classroom a cada sincronização (`deadlines.service.ts`) e **não são gravados no banco**, de propósito: `course_materials` é da turma inteira, e tanto quem recebeu a atividade quanto quem já entregou mudam de aluno para aluno.
- Hoje mostra no máximo 3 entregas dos próximos 7 dias e some quando não há nenhuma.

### Aulas, Detalhes e Materiais

- **Aulas**: a próxima aula vem em destaque, e cada cartão mostra as entregas da semana. A dificuldade saiu: para turmas do Classroom o número era um valor fixo do servidor.
- O servidor grava 08:00 às 09:30 e "Sala a definir" quando o Classroom não informa. `scheduleLabel` e `roomLabel` (`features/aulas/schedule.ts`) mostram isso como não informado.
- **Detalhes da aula**: entregas, quiz (dizendo de quais documentos vêm as perguntas), nota ligada à aula e o caminho para os materiais. Não há mais abas.
- **Materiais** (`/aula-materiais`): atividades, arquivos, vídeos e links em uma lista só. O quiz por arquivo e o andamento da leitura dos PDFs ficam na linha de cada arquivo. As regras estão em `features/aula-detalhes/materiais.ts`.

### Fonte de cada pergunta

- `services/quiz/question-source.ts` acha o documento na leitura do quiz, sem migração, e vale para quizzes antigos. Ordem: quiz pedido para um arquivo só; trecho encontrado no texto do arquivo; título informado pela IA, se existir na aula.
- Sem nenhuma dessas provas, `source` é `null` e o app não mostra fonte. Não inventar uma.

### Explicar com minhas palavras

- Opcional, depois de conferir a resposta. O porquê e o trecho ficam escondidos enquanto o aluno escreve.
- A rota `quiz.reviewExplanation` compara o texto com o material da pergunta e diz o que faltou. A IA não reescreve nem entrega texto pronto.
- O texto não é guardado nem registrado. Sem IA configurada, o app convida o aluno a comparar sozinho; não inventa resultado.

### Falar em vez de escrever

- Usa o reconhecimento de voz do celular (`expo-speech-recognition`, em `hooks/useDictation.ts`). O app recebe só texto, nunca áudio. Está na explicação e no editor de notas.
- O botão não aparece se o celular não tiver o serviço.

### Meu jeito de aprender

- A pergunta "Você é uma pessoa neurodivergente?" vem primeiro e é opcional. Hoje mostra um convite até o aluno responder ou tocar em "Agora não".
- **Sim** abre a lista de condições (TDAH, autismo, dislexia, discalculia, dispraxia, outra). Marcar uma liga os apoios dela na hora, e a tela mostra o que mudou. **Não** e **Prefiro não dizer** deixam o modo padrão.
- São 11 apoios. A ligação entre condição e apoio está em `state/learning-profile.ts`, e as fontes em `docs/neurodivergencia-base-cientifica.md`. Cada apoio muda algo de verdade. Não crie opção sem efeito.
- A escolha manual do aluno vale mais que a sugestão. As telas consultam `supportsAtom`, nunca a condição.
- "Três alternativas" tira uma errada só na tela. A correção continua no servidor, pelo id.
- "Ouvir os textos" usa a voz do celular (`expo-speech`, em `hooks/useReadAloud.ts`). Sem o pacote no build, o ajuste e o botão não aparecem.
- Essa resposta pode indicar condição de saúde, que é dado sensível na LGPD. Fica **só no aparelho** e nunca deve ir para o servidor ou para registros de erro. É apagada ao sair ou quando outra conta entra (`state/device-preferences.ts`).

## 6. Segurança

- **Login obrigatório** nas rotas de aluno (`protectedProcedure`). Rotas de uma aula também conferem a matrícula (`assertEnrolled`).
- **Sessões:** o banco guarda só o hash do token. O hash não serve para entrar. Sessões criadas antes dessa mudança deixaram de valer, e o aluno precisa entrar de novo uma vez.
- **Token do Google:** gravado cifrado (AES-256-GCM, `src/utils/token-crypto.ts`).
- **Limite de pedidos** na geração de quizzes e conferência do domínio `@ucsal.edu.br` no login.

### Entradas do usuário

- Toda rota valida a entrada com Zod, com tamanho máximo. Quem confere de verdade é o servidor; a checagem do app é só conforto.
- SQL: todas as consultas passam pelo Drizzle, que manda os valores separados do comando. Não monte SQL juntando texto.
- Erro inesperado chega ao aluno com mensagem genérica (`trpc/errors.ts`). A mensagem do banco traz o SQL e os valores, então não vai para o app nem inteira para o registro.
- Link do Classroom ou de nota abre por `lib/external-link.ts`, que só aceita site e e-mail.
- Texto que vai para a IA é tratado como dado: perde `<` e `>` e fica entre marcações próprias.
- `test/input-safety.http.test.ts` cobre esses casos. A rota `class.create` foi removida: o app não a usava e qualquer aluno podia criar aulas no banco.

### Chave de criptografia

`TOKEN_ENCRYPTION_KEY` é opcional, com mínimo de 32 caracteres. Sem ela, o servidor usa o `GOOGLE_CLIENT_SECRET`. Todos os servidores ligados ao mesmo banco precisam da mesma chave.

Se a chave mudar:

1. O token antigo fica ilegível. O servidor registra um aviso por aluno e segue como se não houvesse token. Antes, toda rota respondia erro 500.
2. O valor não é apagado do banco, porque voltar a chave anterior resolve.
3. No próximo login, o servidor responde `classroomLinked: false` e o app pede o consentimento do Google outra vez. Isso é necessário porque o Google só envia esse token no primeiro consentimento.
4. Até lá, o aluno usa o app normalmente, mas o Classroom não sincroniza.

## 7. Banco compartilhado

O Postgres remoto é usado por mais de uma pessoa:

- Combine antes qualquer alteração de dados ou de estrutura.
- Não rode `db:migrate` nele. A migração 0008 já foi aplicada à mão.
- A migração 0009 (`weekdays`) foi aplicada à mão em 15/12/2026.
- A migração 0010 (`ranking_preferences`) foi aplicada à mão em 15/12/2026.
- Ligar o servidor apontando para ele também altera dados: há uma limpeza automática da lixeira antiga.

## 8. Como testar

```bash
# servidor (usa um Postgres em memória, não toca no banco remoto)
cd apps/server && npx vitest run && npx tsc --noEmit

# app
cd apps/native && npx jest --testTimeout=30000 && npx tsc --noEmit
```

Se o `tsc` do app reclamar de uma rota que existe, os tipos em `.expo/types` estão velhos. Eles são refeitos pelo `expo start`.

`expo-notifications`, `expo-sharing`, `expo-file-system` e `expo-speech-recognition` têm código nativo: é preciso gerar o app de novo. Em um app antigo, as telas avisam que falta a versão nova, sem travar.

Ainda não conferido em celular real: avisos, arquivo de "Baixar meus dados", login com Google, novo pedido de consentimento, sincronização do Classroom, ícone e tela de abertura.

## 9. Pendências conhecidas

- Turma sem horário no Classroom recebe um horário padrão (08:00 ou, no noturno, 19:00) até alguém corrigir.
- A dificuldade das aulas vindas do Classroom é um valor padrão, não uma avaliação dos alunos.
- Sessão de foco e ajuste de letra dentro do app não foram feitos. O tamanho de letra do celular já vale no app.
- Mudar horário ou sala de uma aula muda para a turma inteira.
- A leitura dos PDFs roda dentro do processo da API. A fila separada é trabalho futuro.
- Os limites de pedidos ficam na memória de um processo. Com mais de um servidor, precisam ir para um lugar comum (ex.: Redis). Atrás de um proxy, configure `trustProxy` no Fastify, senão todos parecem ter o mesmo IP no limite de login.
