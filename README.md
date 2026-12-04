# Seguidores

Ferramenta web simples, responsiva e intuitiva para cruzar as listas de **Seguindo**, **Seguidores** e **Amigos Próximos** exportadas do Instagram, facilitando a conferência de perfis e o acompanhamento do que já foi revisado.

## Funcionalidades

- **Cruzamento automático de listas:** identifica quem **Só te segue**, quem **Só você segue**, os perfis **Mútuos** e destaca quem está na sua lista de **Amigos Próximos**.
- **Suporte a HTML e JSON:** aceita arquivos nos formatos `.html` e `.json` exportados diretamente pelo Instagram (com suporte a múltiplos arquivos por categoria).
- **Limpeza automática de contas removidas:** ignora automaticamente registros de perfis deletados (`__deleted__...`) durante a leitura dos arquivos.
- **Marcação rápida de conferência (**`OK`**):** marque manualmente os perfis já revisados ou clique diretamente no `@usuário` para abrir o perfil no Instagram e marcá-lo automaticamente como `OK`.
- **Busca e filtros:** pesquise por `@usuário` ou nome e filtre entre todos os perfis, apenas os sem marcação ou os já marcados como `OK`.
- **Visualização adaptável:** permite ocultar ou exibir as **instruções**, a área de **arquivos** e o **resumo numérico**, deixando a tela mais limpa para conferir listas no celular.
- **Instalável como aplicativo (PWA):** pode ser instalado na tela inicial do Android ou iOS diretamente pelo navegador, abrindo em tela cheia e funcionando offline.
- **Gerenciamento simples:** opções dedicadas para limpar apenas as marcações de `OK` (mantendo as listas carregadas) ou apagar todos os dados locais.

## Como usar

1. Acesse a [Central de Contas do Instagram](https://accountscenter.instagram.com/info_and_permissions/dyi/?theme=dark\&utm_source=chatgpt.com) e solicite a exportação das suas informações de **Seguidores e Seguindo** (em formato **HTML** ou **JSON**).
2. Abra a página do projeto no navegador (ou instale no celular pelo botão **Instalar app** / menu do navegador).
3. Extraia o `.zip` baixado e envie os arquivos de **Seguindo** (`following`), **Seguidores** (`followers_1`) e, opcionalmente, **Amigos Próximos** (`close_friends`).
4. Navegue pelas abas, use a busca ou os filtros e toque nos perfis para conferir e marcar como `OK`.

## Estrutura do projeto

```
seguidores/
├── index.html
├── manifest.json
├── sw.js
├── icon.jpg
├── README.md
├── css/
│   └── styles.css
└── js/
    └── app.js
```

## Privacidade

Todo o processamento acontece 100% localmente no seu navegador. Os arquivos carregados e as marcações feitas ficam salvos apenas no armazenamento local (`localStorage`) do seu dispositivo — nenhum dado pessoal é enviado para servidores externos ou armazenado neste repositório.

## Créditos

Projeto idealizado por [@imrubensp](https://www.instagram.com/imrubensp) e desenvolvido com o apoio de Inteligência Artificial (*Gemini*).