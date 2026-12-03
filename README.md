# Gestor de Seguidores & Seguindo

Ferramenta web simples, responsiva e intuitiva para cruzar as listas de **Seguindo**, **Seguidores** e **Amigos Próximos** exportadas do Instagram, facilitando a conferência de perfis e o acompanhamento do que já foi revisado.

## Funcionalidades

* **Cruzamento automático de listas:** identifica quem **Só te segue**, quem **Só você segue**, os perfis **Mútuos** e destaca quem está na sua lista de **Amigos Próximos**.

* **Suporte a HTML e JSON:** aceita arquivos nos formatos `.html` e `.json` exportados diretamente pelo Instagram (com suporte a múltiplos arquivos por categoria).

* **Marcação rápida de conferência (`OK`):** marque manualmente os perfis já revisados ou clique diretamente no `@usuário` para abrir o perfil no Instagram e marcá-lo automaticamente como `OK`.

* **Busca e filtros:** pesquise por `@usuário` ou nome e filtre entre todos os perfis, apenas os sem marcação ou os já marcados como `OK`.

* **Visualização adaptável:** permite ocultar ou exibir tanto a área de envio de arquivos quanto o resumo numérico, facilitando o uso em telas menores como celulares.

* **Instalável como aplicativo (PWA):** pode ser instalado na tela inicial do Android (ou iOS) diretamente pelo navegador, abrindo em tela cheia e funcionando também offline.

* **Gerenciamento simples:** opções dedicadas para limpar apenas as marcações de `OK` (mantendo as listas carregadas) ou apagar todos os dados locais.

## Como usar

1. Solicite e baixe a cópia das suas informações na Central de Contas do Instagram (em formato **HTML** ou **JSON**).

2. Abra a página do projeto no navegador (ou instale como aplicativo no celular através do botão **Instalar app** / menu do navegador).

3. Carregue os arquivos de **Seguindo**, **Seguidores** e, opcionalmente, **Amigos Próximos**.

4. Navegue pelas abas, utilize a busca ou os filtros e clique nos perfis para conferir e marcar como `OK`.

## Privacidade

Todo o processamento acontece 100% localmente no seu navegador. Os arquivos carregados e as marcações feitas ficam salvos apenas no armazenamento local (`localStorage`) do seu dispositivo — nenhum dado pessoal é enviado para servidores externos ou armazenado neste repositório.

## Créditos

Projeto idealizado e desenvolvido com o apoio de Inteligência Artificial (**Gemini**).