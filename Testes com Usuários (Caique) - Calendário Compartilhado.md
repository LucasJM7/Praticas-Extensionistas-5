## Aluno: Caique Santos Bezerra | Nº de Matrícula: 202323376 | Nome do Projeto: CrecheNow
## Curso: Engenharia de Software (5º PERÍODO) | Matéria: Práticas Extensionistas Integradoras V

# Teste de Usabilidade — Calendário Compartilhado (CrecheNow)

## 1. Planejamento

**Objetivo:** Avaliar a usabilidade da feature "Calendário Compartilhado" do sistema CrecheNow, medindo taxa de sucesso, tempo de execução e satisfação do usuário.

**Feature testada:** Calendário Compartilhado — permite que pais, professores e secretaria visualizem eventos, cardápio, agenda e dias letivos em interface unificada (semanal, mensal e anual).

**Método:** Teste de usabilidade moderado.

**Participantes:** 2 usuários reais (2 responsáveis).

**Duração:** Aproximadamente uns 20 minutos por sessão.

**Métricas coletadas:**
- Taxa de sucesso por tarefa (concluiu / parcial / não concluiu)
- Tempo de execução (segundos)
- Feedback qualitativo

---

## 2. Roteiro do Teste

### Tarefas (12 min)

**Tarefa 1 — Acesso inicial**
- Enunciado: "Acesse o sistema e encontre o calendário."
- Tempo máximo esperado: 15s

**Tarefa 2 — Visualização semanal**
- Enunciado: "Veja o que está programado para esta semana."
- Tempo máximo esperado: 20s

**Tarefa 3 — Navegação entre períodos**
- Enunciado: "Agora veja o calendário do mês inteiro. Depois, do ano inteiro."
- Tempo máximo esperado: 30s

**Tarefa 4 — Identificação de evento**
- Enunciado: "Existe algum evento especial marcado para este mês? Qual?"
- Tempo máximo esperado: 25s

**Tarefa 5 — Dia sem aula**
- Enunciado: "Tem algum dia sem aula neste mês? Em que dia?"
- Tempo máximo esperado: 25s

**Tarefa 6 — Retorno ao início**
- Enunciado: "Volte para a visão semanal."
- Tempo máximo esperado: 15s

### Encerramento (6 min)
1. Aplique o questionário SUS (seção 3)
2. Pergunte: "O que você mudaria no calendário?"
3. Agradeça e encerre.

---

## 3. Coleta de Dados

### Participante 1
- **Nome:** Antônio Macedo Rodrigues
- **Perfil:** Responsável (pai)
- **Data do teste:** 14/12/2026

| Tarefa                       | Sucesso (S/P/N) | Tempo (s) | Precisou ajuda?                                                                         |
|------------------------------|-----------------|-----------|-----------------------------------------------------------------------------------------|
| 1 | Acesso inicial           | S               | 1m        | O participante só teve dúvidas em relação a demora para abrir o calendário.             |
| 2 | Visualização semanal     | S               | 20s       | Não, o participante só comentou que é difícil de ler o que tá nos cards.                |
| 3 | Navegação entre períodos | S               | 30s       | Não, mas o participante comentou que as setas poderiam ser maiores.                     |
| 4 | Identificação de evento  | P               | 1m        | O participante não conseguiu achar olhando para a parte mês e sim a do ano.             |
| 5 | Dia sem aula             | S               | 20s       | Não, ele identificou rapidamente que as partes cinzas são os dias sem aula.             |
| 6 | Retorno ao início        | S               | 10s       | Não, ele entendeu perfeitamente como trocar entre semanal, mensal e anual.              |

**Comentários do Participante 1:**
- "Gostei muito de tudo que vi. Achei ele bem fácil de entender, mas queria que fosse maior o tamanho dele para ser mais fácil de ler tudo que tem no dia."
- "E me incomodou bastante a demora para mudar as abas, mas me disseram que isso era por ser uma versão de teste então não tenho problemas com isso."

### Participante 2
- **Nome:** Maria de Oliveira Figueiredo
- **Perfil:** Responsável (tia)
- **Data do teste:** 14/12/2026

| Tarefa                       | Sucesso (S/P/N) | Tempo (s) | Precisou ajuda?                                                                         |
|------------------------------|-----------------|-----------|-----------------------------------------------------------------------------------------|
| 1 | Acesso inicial           | P               | 3m        | A participante teve dificuldades em achar o calendário e achou o menu meio bagunçado.   |
| 2 | Visualização semanal     | P               | 40s       | Um pouco, a participante achou os botões e as letras bem pequenas.                      |
| 3 | Navegação entre períodos | S               | 30s       | Não, mas a participante comentou também que as setas poderiam ser maiores.              |
| 4 | Identificação de evento  | P               | 2m        | A participante não conseguiu achar onde mostrava isso e pediu ajuda para saber onde ver.|
| 5 | Dia sem aula             | P               | 1m        | Um pouco, pois, segundo a participante, não tem uma identificação muito clara disso.    |
| 6 | Retorno ao início        | S               | 10s       | Não, ela entendeu bem como funciona a troca entre semanal, mensal e anual.              |

**Comentários P2:**
- "Gostei muito da ideia do aplicativo, mas achei ele muito difícil de entender agora. É bem pouco intuitivo e o menu é muito bagunçado, mas vi que ele funciona bem apesar de tudo isso."

---

## 4. Relatório Final

### Resultados qualitativos

#### O que funcionou bem
- **Navegação entre períodos:** Ambos os participantes conseguiram entender e usar a troca entre visão semanal, mensal e anual sem dificuldades.
- **Identificação de dias sem aula:** O Antônio identificou rapidamente que as partes cinzas representam dias sem aula, mostrando que a codificação visual por cores está funcionando para pelo menos parte dos usuários.

#### Problemas identificados
- **Tamanho dos elementos:** Os dois participantes reclamaram que os botões, letras e cards são muito pequenos, dificultando a leitura.
- **Localização de eventos:** Nenhum dos dois participantes conseguiu encontrar facilmente onde visualizar os eventos no calendário mensal.
- **Organização do menu:** A Maria achou o "menu meio bagunçado" e teve dificuldade inicial para encontrar o calendário.

#### Sugestões dos usuários
- **Aumentar o tamanho dos elementos:** Tanto o Antônio quanto a Maria sugeriram que os botões, textos e cards deveriam ser maiores para facilitar a leitura.
- **Melhorar a identificação visual de eventos:** Criar uma forma mais clara de destacar dias com eventos no calendário mensal, já que os usuários não conseguiram encontrar essa informação facilmente.
- **Aumentar o tamanho das setas de navegação:** Ambos os participantes comentaram que as setas para navegar entre períodos poderiam ser maiores.
- **Organizar melhor o menu:** A Maria disse que o menu está "bagunçado" e precisa de uma organização mais intuitiva.

### Conclusões e recomendações

1. **Aumentar tamanho dos elementos visuais:** Redimensionar botões, textos e cards do calendário para melhorar a legibilidade. Esta foi a reclamação mais consistente entre os dois participantes.
2. **Melhorar destaque visual para eventos:** Implementar uma forma mais evidente de mostrar dias com eventos no calendário mensal, como ícones maiores, cores mais chamativas ou tooltips explicativos.
3. **Otimizar performance de navegação:** Investigar e melhorar o tempo de resposta ao trocar entre as visões (semanal/mensal/anual), já que o Antônio reclamou da demora.
4. **Reorganizar menu de navegação:** Simplificar a estrutura do menu para tornar o acesso ao calendário mais intuitivo, especialmente para usuários menos familiarizados com o sistema.

### Limitações
- Amostra pequena (2 participantes)
- Ambos os participantes são responsáveis (pais/tios), não teve professores ou secretaria que também usam o sistema
- Teste realizado em apenas um dia (14/12/2026)
- Sistema em versão de teste, o que pode ter afetado a performance percebida pelos usuários
