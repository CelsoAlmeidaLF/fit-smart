# Documentação Técnica — Fit Smart (`v1.10.2`)

**Projeto:** Fit Smart (Nutrição, Evolução de Peso, Hidratação & Hábitos)  
**Diretório:** `11. STK-CRM-FITNESS/preview/stk-wb-fit-smart`  
**URL de Homologação:** https://celsoalmeidalf.github.io/fit-smart/hom/  
**Arquitetura:** Hexagonal (Ports & Adapters) · PWA Local-First  
**Data:** 2026-12-10  

---

## 1. Índice

1. [Índice](#1-índice)
2. [Apresentação](#2-apresentação)
3. [Arquitetura](#3-arquitetura)
4. [Regras de Negócio](#4-regras-de-negócio)
5. [Regras Técnicas](#5-regras-técnicas)
6. [Requisitos Funcionais](#6-requisitos-funcionais)
7. [Requisitos Não Funcionais](#7-requisitos-não-funcionais)
8. [Critérios de Aceite](#8-critérios-de-aceite)
9. [Critérios de Teste](#9-critérios-de-teste)
10. [Glossário](#10-glossário)
11. [Referências](#11-referências)

---

## 2. Apresentação

O **Fit Smart** é um aplicativo Web Progressivo (PWA) local-first focado em controle nutricional, evolução ponderal e hidratação diária. Construído em Arquitetura Hexagonal com 10 temas de Design System, entrega:
- **Painel Inicial Rápido:** chips de 1 toque (`+250 ml` / `+500 ml` para água) e botão **Repetir refeição de ontem** em 1 toque.
- **Evolução de Peso com Média Móvel de 7 Dias:** linha suavizada sobre os registros diários para filtrar oscilações de retenção hídrica, além de marcos de peso (*milestones*).
- **Diário Alimentar & Metas:** registro de refeições, calorias e macronutrientes com valores padrão seguros (`FoodEntryModel.defaultRef`).
- **Segurança & Privacidade:** bloqueio por PIN local, política de privacidade transparente (`docs/politica-de-privacidade.md`) e atualização resiliente de Service Worker.

---

## 3. Arquitetura

```mermaid
flowchart TD
    UI["UI Layer (src/ui — Início, Nutrição, Peso, Configurações, 10 Temas)"]
    APP["Application Layer (src/application — Controllers, Services)"]
    DOM["Domain Layer (src/domain — FoodEntryModel, WeightModel, MovingAverage7d)"]
    INFRA["Infrastructure Layer (src/infrastructure — Storage, Firebase, sw.js)"]
    EXT["External (LocalStorage / Cache API / Firebase)"]

    UI --> APP
    APP --> DOM
    APP --> INFRA
    INFRA --> EXT
```

---

## 4. Regras de Negócio

| ID | Regra | Detalhamento |
| :--- | :--- | :--- |
| **RN-01** | Média Móvel de 7 Dias | Calcula a média aritmética deslizante dos registros de peso na janela de 7 dias para suavizar picos de retenção hídrica. |
| **RN-02** | Repetir Refeição de Ontem | Copia os itens da última refeição equivalente do dia anterior para o dia atual com 1 toque. |
| **RN-03** | Hidratação Rápida | Incrementos instantâneos de `+250 ml` e `+500 ml` somados à meta hídrica diária. |
| **RN-04** | Defaults Seguros de Refeição | `FoodEntryModel.defaultRef(hour, refs)` sempre resolve uma refeição válida mesmo sem argumentos explícitos. |

---

## 5. Regras Técnicas

- **RT-01:** `registerServiceWorker()` é invocado **antes** de `appController.init()` em `Program.start()`, impedindo *update deadlock* em caso de erro de boot.
- **RT-02:** Service Worker (`sw.js`) utiliza estratégia *network-first* para `.js`, `.css` e `.html`, validado por `tools/sync-sw.mjs` (`77/77` assets).
- **RT-03:** Sanitização anti-XSS em todas as entradas de usuário e 10 temas CSS selecionáveis em Configurações.

---

## 6. Requisitos Funcionais

- **RF-01:** Registrar refeições, calorias, macros e repetir refeição de ontem em 1 toque.
- **RF-02:** Registrar ingestão de água via chips rápidos (`+250 ml`, `+500 ml`).
- **RF-03:** Registrar peso diário e visualizar gráfico com curva de média móvel de 7 dias.
- **RF-04:** Selecionar entre os 10 temas de Design System em Configurações.
- **RF-05:** Proteger acesso local com PIN e exportar/importar backup.

---

## 7. Requisitos Não Funcionais

- **RNF-01:** Offline-first (LocalStorage + Service Worker network-first com fallback em cache).
- **RNF-02:** Interface mobile-native com botões táteis e zero emojis como ícones.
- **RNF-03:** Proteção contra XSS e recuperação segura de sessão/PIN.

---

## 8. Critérios de Aceite

- **CA-01:** Todos os `74/74` testes unitários passam (`npm test`).
- **CA-02:** `sw:check` aprova `77/77` assets no Service Worker.
- **CA-03:** Tela inicial carrega sem `TypeError`, exibindo chips de água, repetir refeição e gráfico de peso com média móvel.

---

## 9. Critérios de Teste

- **Unitários (`test/*.test.js`):** 16 arquivos de teste (`74/74 PASS`) cobrindo `health-models`, `smart-evolution`, `weight-milestones`, `pin-lock`, `security-baseline`, `xss-sanitizer` e `sw-precache`.
- **Integridade PWA:** `node tools/sync-sw.mjs --check`.

---

## 10. Glossário

- **Média Móvel de 7 Dias:** Indicador estatístico que suaviza variações diárias de peso corporal causadas por retenção hídrica.
- **Update Deadlock:** Cenário em que um erro de inicialização impede o registro de um novo Service Worker; mitigado registrando o SW antes do `init()`.

---

## 11. Referências

- **Homologação:** https://celsoalmeidalf.github.io/fit-smart/hom/
- **Política de Privacidade:** `docs/politica-de-privacidade.md`
- **Histórico de Versões:** `CHANGELOG.md`
