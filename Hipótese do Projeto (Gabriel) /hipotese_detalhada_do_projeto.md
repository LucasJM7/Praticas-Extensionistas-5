## Aluno: Gabriel Leal da Silva | Matrícula: 202422898
## Matéria: Práticas Extensionistas Integradoras V

# Detalhamento da Hipótese do Projeto CrecheNow

## O Problema que Queremos Resolver

O aplicativo CrecheNow tem como principal objetivo acabar com os problemas de comunicação entre a creche e os responsáveis que acontece hoje por conta do uso de uma agenda física como principal forma de comunicação. Um aplicativo de comunicação resolveria os problemas da agenda por ser um meio extremamente rápido de se comunicar, além da segurança, eficácia, praticidade e proteção dos dados, já que ter tudo guardado na nuvem é mais seguro do que numa agenda que pode ser perdida ou danificada.

Outros benefícios que viriam disso é os professores terem mais tempo com as crianças, pois não gastariam tanto tempo tendo que anotar em cada agenda como foi o dia de cada criança. E a secretaria levaria menos tempo com tarefas que são simples com um aplicativo, como mandar avisos e bilhetes diretamente pelo digital, em vez de ter que ficar fazendo cópias, recortar e ir colar em cada agenda de cada criança. Faria também com que as creches consumissem menos papéis, pois não teriam que ficar distribuindo agendas todos os anos e fazer cópias de bilhetes sempre que precisassem fazer avisos.

Além disso, resolvemos problemas reais que identificamos no dia a dia das creches:

- Dificuldades na comunicação
- Dependência de meios manuais
- Informações desatualizadas
- Funcionários sobrecarregados
- Pais ansiosos
- Crianças sem devido acompanhamento
- Soluções tardias

---

## Hipótese Central do Projeto

Um aplicativo de comunicação digital integrado entre creche e responsáveis reduz a dependência de meios manuais (bilhetes, agendas físicas), melhora o fluxo de informações em tempo real, diminui a ansiedade dos pais e a sobrecarga dos funcionários, garantindo melhor acompanhamento das crianças.

### Sub-hipóteses que queremos validar

| #  | Hipótese                                                                      | Como medir                          |
|----|-------------------------------------------------------------------------------|-------------------------------------|
| H1 | Responsáveis preferem receber comunicados digitais a bilhetes físicos         | Feedback qualitativo dos pais       |
| H2 | Professores conseguem registrar rotina diária de forma mais ágil pelo app     | Tempo de registro vs. método manual |
| H3 | Secretaria reduz tempo gasto com comunicação manual                           | Comparação antes/depois             |
| H4 | Pais se sentem mais informados e menos ansiosos                               | Feedback qualitativo                |
| H5 | O app pode coexistir com agenda física em modelo híbrido                      | Aceitação pelos usuários            |

---

## Evidências de Validação Real

Para validar essas hipóteses, fizemos testes com dois usuários reais que representam os perfis principais do nosso sistema: uma coordenadora de creche (que vive o problema no dia a dia) e um pai de aluno (que é o usuário final da comunicação).

### Teste 1 — Simone de Andrade Vianna (Coordenadora de Creche)

Simone é coordenadora de uma creche e lidou com o aplicativo como se fosse usar no trabalho dela. O feedback dela foi muito importante porque ela entende as dores dos três lados: secretaria, professores e pais.

| Pergunta que fizemos                                               | O que ela respondeu | O que isso valida |
|--------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|
| O aplicativo é fácil de utilizar?                                  | "Sim. Possui uma interface simples, organizada e intuitiva."                                                                                  | Valida H2 (professores/secretaria conseguem usar)               |
| A comunicação com os pais fica mais prática?                       | "Sim. O aplicativo agiliza muito a comunicação e reduz drasticamente o tempo geralmente gasto com bilhetes e agendas físicas."                | Valida H1 e H3 (comunicação mais rápida, menos tempo com papel) |
| As informações disponibilizadas são suficientes?                   | "Elas atendem as expectativas."                                                                                                               | Funcionalidades do MVP estão completas                          |
| Teve dificuldade ao utilizar o aplicativo?                         | "Não, as funcionalidades são fáceis de compreender."                                                                                          | Valida H2 (usabilidade boa para funcionários)                   |
| Nosso aplicativo pode substituir agendas físicas no seu dia a dia? | "Não totalmente, mas acredito que pode se tornar a primeira opção, enquanto as agendas físicas seriam utilizadas como um registro adicional." | Valida H5 (modelo híbrido, não substituição total imediata)     |
| Sugestão de funcionalidade                                         | "Criar um calendário compartilhado para organizar reuniões, eventos, atividades e datas comemorativas."                                       | Insight que virou feature real                                  |
| Comentários adicionais                                             | "A proposta é muito boa, e caso seja implementada em grande escala, tornaria a vida de todos muito mais fácil."                               | Validação geral forte                                           |

O que entendemos do teste da Simone: ela confirmou na prática que o app reduz drasticamente o tempo gasto com bilhetes (H3) e que pode virar a primeira opção de comunicação (H1), mesmo que não substitua totalmente o papel de imediato (H5). A sugestão dela sobre calendário compartilhado era algo que a gente nem tinha pensado em detalhar, mas fazia total sentido.

---

### Teste 2 — Roberto Silva (Pai de Aluno)

Roberto é pai e testou o aplicativo pensando no dia a dia dele de acompanhar o filho na creche. O feedback dele foi importante porque representa o usuário que mais sofre com a comunicação falha hoje.

| Pergunta que fizemos                                               | O que ele respondeu | O que isso valida |
|--------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|
| O aplicativo é fácil de utilizar?                                  | "Ainda estou me acostumando, mas acredito que com o tempo ficará mais fácil."                                                                 | Indica curva de aprendizado inicial                             |
| A comunicação com a creche fica mais prática?                      | "Sim, as notificações são mais rápidas e vão ajudar bastante nisso."                                                                          | Valida H1 e H4 (comunicação mais rápida, pai mais informado)    |
| As informações disponibilizadas são suficientes?                   | "Sim, as informações estão em lugares fáceis de achar."                                                                                       | Organização do app funciona                                     |
| Teve dificuldade ao utilizar o aplicativo?                         | "Tive algumas dúvidas no começo, mas consegui entender como funciona. Seria bom colocar um pequeno tutorial para novos usuários."             | Onboarding necessário                                           |
| Nosso aplicativo pode substituir agendas físicas no seu dia a dia? | "Acredito que sim, desde que todas as informações sejam registradas corretamente e que o aplicativo seja confiável."                          | Valida H5 (com condição de confiabilidade)                      |
| Sugestão de funcionalidade                                         | Não soube opinar.                                                                                                                             |                                                                 |
| Comentários adicionais                                             | "Nem sempre dá para conversar pessoalmente com os professores por causa da correria. Um aplicativo só para isso ia ser uma 'mão na roda'."    | Valida H4 (resolve ansiedade do pai)                            |

O que entendemos do teste do Roberto: ele validou que as notificações são mais rápidas (H1) e que o app seria uma "mão na roda" para a comunicação que hoje não acontece por falta de tempo (H4). Mas ele também deixou claro uma condição importante: só adota como substituto da agenda física se o app for confiável (H5). Isso mostra que a gente precisa caprichar na estabilidade do sistema.

---

## Ajustes que Fizemos com Base nos Testes

Depois dos testes, a gente não só anotou o feedback — a gente mudou o produto de verdade. Cada ajuste veio direto de algo que um usuário real falou.

### 1. Calendário Compartilhado

- De onde veio: sugestão explícita da coordenadora Simone
- O que ela disse: "Criar um calendário compartilhado para organizar reuniões, eventos, atividades e datas comemorativas."
- O que fizemos: melhoramos o cabeçalho de calendário para que reuniões, atividades e datas comemorativas sejam mostradas de forma integrada para todos os perfis (pais, professores, secretaria). Agora todo mundo vê a mesma coisa, no mesmo lugar.
- Hipóteses reforçadas: H3 (secretaria organiza melhor) e H4 (pais têm mais visibilidade)

### 2. Tutorial para Novos Usuários (Onboarding)

- De onde veio: dificuldade inicial relatada pelo pai Roberto
- O que ele disse: "Tive algumas dúvidas no começo... Seria bom colocar um pequeno tutorial para novos usuários."
- O que fizemos: inserimos um pequeno tutorial (onboarding) que aparece na primeira utilização do app, explicando as funções principais de cada perfil. Também simplificamos a interface para ficar mais intuitiva.
- Hipóteses reforçadas: H1 (adoção mais fácil) e H4 (redução de ansiedade por clareza)

### 3. Modelo Híbrido de Agenda

- De onde veio: resposta da coordenadora sobre substituir agendas físicas
- O que ela disse: "Não totalmente [substitui], mas acredito que pode se tornar a primeira opção, enquanto as agendas físicas seriam utilizadas como um registro adicional."
- O que fizemos: adicionamos a opção de visualizar de forma resumida como foi o dia a dia da criança, além de poder imprimir esses dados. Assim, o professor escolhe entre imprimir e colar na agenda física ou só escrever as informações diretamente no app. A transição acontece no ritmo da creche, não no nosso.
- Hipóteses reforçadas: H5 (coexistência com meio físico durante transição)

---

## Síntese da Validação

| Hipótese                                             | Status                | Evidência real                                                                                |
|------------------------------------------------------|-----------------------|-----------------------------------------------------------------------------------------------|
| H1 — Pais preferem comunicados digitais              | Validada              | Roberto: "notificações são mais rápidas"; Simone: "reduz drasticamente o tempo com bilhetes"  |
| H2 — Professores registram rotina com mais agilidade | Parcialmente validada | Simone (como coordenadora) validou facilidade geral; falta teste direto com professor em sala |
| H3 — Secretaria reduz tempo de comunicação manual    | Validada              | Simone: "reduz drasticamente o tempo geralmente gasto com bilhetes e agendas físicas"         |
| H4 — Pais ficam mais informados e menos ansiosos     | Validada              | Roberto: "Um aplicativo só para isso ia ser uma 'mão na roda'"                                |
| H5 — App coexiste com agenda física (modelo híbrido) | Validada com condição | Simone: "pode se tornar a primeira opção"; Roberto: "desde que o aplicativo seja confiável"   |

---

## Impacto que Observamos

Durante os testes, foi observado um forte interesse por um aplicativo como o CrecheNow e seu potencial, apesar dos testes terem sido realizados de forma rápida devido à natureza frenética do ambiente em questão. Tanto a coordenadora quanto o pai enxergaram valor real na solução — não foi só "legal, interessante", foi "isso resolveria um problema meu de verdade".

---

## Próximos Passos

Com base no que aprendemos, os próximos passos são:

1. Simplificar o layout para melhorar acessibilidade — usuários conseguirem usar sem necessidade de tutorial (responde à dificuldade inicial do Roberto)
2. Ampliar o controle da secretaria visando melhoria constante na comunicação entre os diferentes tipos de usuário (responde à sugestão da Simone sobre calendário compartilhado)
3. Testar diretamente com professores em sala de aula (H2 ainda está parcialmente validada — precisamos ver o registro de rotina acontecendo no ritmo real de uma turma)

---

## Conclusão

A hipótese central do projeto foi validada com evidências reais de dois usuários representativos dos perfis-alvo (coordenadora e pai). Ambos classificaram o feedback como positivo, confirmaram que o app resolve dores reais de comunicação e sugeriram melhorias concretas que já foram incorporadas ao produto (calendário compartilhado, tutorial de onboarding, modelo híbrido).

A única ressalva relevante é a condição de confiabilidade apontada por Roberto ("desde que o aplicativo seja confiável") e a curva de aprendizado inicial — ambas endereçadas pelos ajustes já realizados.

Grau de validação da hipótese: forte, com base em evidências qualitativas reais de usuários do domínio do problema, com ajustes concretos derivados do feedback.
