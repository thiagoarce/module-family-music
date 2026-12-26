# Family Music

Player doméstico independente, pensado para o navegador de Smart TVs LG/webOS, celular e computador. HTML/CSS/JavaScript sem dependências, servidor de mídia ou build.

## Executar

- Local: execute `python3 -m http.server 8080` na raiz e abra http://localhost:8080.
- Cloudflare Pages: conecte este repositório; framework None, sem build command, output directory `.` (raiz). Configure acesso privado (Cloudflare Access) se for conectar fontes pessoais. O código pode ser público; não publique catálogos privados, tokens ou mídias.
- Na LG: abra o endereço no navegador, adicione aos favoritos, escolha uma playlist com o controle remoto e pressione OK. A primeira reprodução pode exigir uma ação manual.

## Estado da v0.2

- 12 presets: misturado, clipes, infantil, áudio, multilíngue, dormir, cânticos, favoritas, lançamentos, vídeos, internacional e trilhas.
- Filtros por categoria, idioma e formato; filas aleatórias, alfabéticas, recentes e alternadas por idioma.
- Favoritas e playlists personalizadas persistidas no navegador; temporizador, fila, avançar/voltar, reprodução contínua e tela escura na área de áudio.
- Importação de MP3/MP4 locais por sessão e de referências JSON por arquivo, texto ou URL HTTPS com CORS.
- Navegação direcional para TVs; fallback quando autoplay/tela cheia não for suportado.
- Sem analytics, dependências externas ou cópias de mídias no repositório.

**Catálogo v0.2:** a função Pages `/api/catalog?lang=pt-BR` consulta somente os links de download publicados pelo site oficial, com lista fixa de 12 coleções, e retorna referências MP3/MP4. O navegador carrega português no início e idiomas adicionais sob demanda. Nenhum áudio ou vídeo é armazenado ou servido pelo projeto. Uso pessoal e não comercial; não redistribua mídias. Consulte https://www.jw.org/pt/termos-de-uso/. A integração não é oficial e a reprodução na LG ainda precisa de validação. Datas são de modificação dos arquivos, não necessariamente de lançamento.

## Formato de catálogo

O feed retorna um array ou objeto com a propriedade `tracks`:

```json
{
  "tracks": [
    {
      "id": "musica-001",
      "title": "Exemplo de faixa própria",
      "language": "pt-BR",
      "category": "children",
      "audioUrl": "https://example.com/audio.mp3",
      "videoUrl": "https://example.com/video.mp4",
      "date": "2026-12-09",
      "tags": ["calm"]
    }
  ]
}
```

URLs do exemplo são ilustrativas e não são arquivos reais. Pelo menos um formato é obrigatório. ID estável e idioma identificam a faixa; versões em idiomas diferentes não são deduplicadas entre si. Categorias: clips, children, vocals, instrumental, soundtrack, international, other. Idiomas: códigos BCP 47 recomendados (pt-BR, en, es etc.). A tag calm habilita a playlist de dormir quando há áudio. Datas ISO 8601 permitem ordenar lançamentos. O modo misto prefere vídeo quando existe; o modo áudio exige URL de áudio própria, não converte MP4.

Atualizar catálogo agrega referências; para remover entradas desatualizadas, limpe a biblioteca e reimporte. O feed precisa de HTTPS, CORS compatível com a origem do player e acesso autorizado. Não coloque credenciais em URLs. Arquivos locais não persistem após recarregar. Não há streaming de arquivos locais de um celular para a TV nesta versão.

## Próximos passos

1. Validar player no modelo real da LG, H.264/AAC e MP3, foco por controle remoto, autoplay após ended e comportamento do modo tela cheia.
2. Validar o retorno real do serviço de download, cobertura de coleções e idiomas, disponibilidade dos formatos e cache; não rastrear páginas nem redistribuir mídia.
3. Adicionar persistência de preferências completas e restauração de fila; gerenciamento/remoção de playlists e referências individuais; modo tela preta integral.
4. Adicionar pareamento privado TV/celular via Cloudflare Worker/Durable Objects, com autenticação, expiração e comandos limitados.
5. Testes automatizados de filtros, alternância, repetição, falhas e normalização; testes reais de reprodução em webOS e Safari.

## Critérios de aceitação para o catálogo

- Carregar todas as coleções musicais pertinentes de uma fonte autorizada sem cadastrar faixa por faixa.
- Distinguir clipes, músicas infantis, versões cantadas, instrumentais, trilhas e músicas internacionais; preservar títulos, idioma e disponibilidade real de MP3/MP4.
- Importar múltiplos idiomas, manter IDs estáveis, não misturar idiomas em uma faixa, não duplicar versões e nunca inventar URLs.
- Se indisponível, manter o último catálogo válido, informar erro e permitir importação manual.
- Não copiar ou re-hospedar mídias protegidas; nenhum segredo ou catálogo pessoal em commits públicos.

## Teste manual

Importe dois arquivos próprios de áudio e dois vídeos, em categorias/idiomas diferentes. Teste modo misto, áudio e vídeo; confira avanço automático, fim sem repetição, repetição contínua, favorita, playlist multilíngue, timer e recarga. Verifique também URL inválida, feed indisponível e autoplay bloqueado. Os testes em hardware LG ainda não foram realizados.

## Catálogo integrado

A função Pages usa os endereços de download publicados em https://www.jw.org/pt/biblioteca/musicas-canticos/. O serviço devolve referências para arquivos públicos; a TV toca diretamente do CDN. O formato de vídeo prefere 480p e depois 720p e 360p. Português, inglês, espanhol, francês, italiano, japonês, coreano e alemão são opções iniciais, sujeitas à disponibilidade da fonte. As coleções ficam limitadas às listadas na função. A atualização preserva referências antigas se houver falhas. Teste de parser com dados sintéticos e URL simulada passou; o endpoint em produção não foi verificado. Para uso local com a função, use Wrangler Pages Dev, não apenas o servidor Python.

## v0.3 — Libras e audiodescrição

- Playlist Clipes em Libras (código LSB na fonte; bzs no app) e opção Libras nos filtros de idioma.
- Audiodescrição: excluir (padrão), incluir ou somente. A preferência é persistida e aplicada às playlists e à biblioteca. Variantes reconhecidas por flags, título ou nome de arquivo são separadas na importação; o filtro não altera o áudio original.
- O cache do catálogo é invalidado na atualização. A identificação depende dos metadados fornecidos pelo serviço e dos padrões conhecidos, portanto precisa de validação com amostras reais. Não há garantia de que toda variante seja identificada.
- Teste sintético: separação de versões normais e descritas, preservação de MP3 e identificação de LSB passaram. Retorno real do serviço e reprodução em TV ainda não verificados nesta revisão.

## v0.4 — Player próprio e próxima faixa

- Controles HTML próprios sobre o vídeo/áudio, barra de progresso, pausa, avanço, favoritos e tela cheia do contêiner. Modo teatro CSS quando a API Fullscreen não está disponível. Controles recolhem após 5 segundos durante reprodução e reaparecem com movimento, toque ou tecla.
- Cartão A seguir com título, idioma, categoria e contagem regressiva nos últimos 15 segundos. A próxima fila aleatória é preparada antes da transição para que a prévia corresponda à faixa real inclusive na virada do ciclo.
- Pular final: 3 segundos por padrão, ajustável para 0, 2, 3, 4, 5 ou 7 segundos. Aplica-se somente a vídeos oficiais de clipes ou músicas infantis com duração superior a 30 segundos, quando existe próxima faixa. Nunca modifica nem re-hospeda os arquivos de origem. É um avanço por tempo, não detecção visual de créditos: pode interromper música ou deixar créditos residuais. Desative para reprodução integral.
- Testes sintéticos de condições de corte e consistência da próxima faixa na virada da fila passaram; sintaxe JavaScript validada. Ainda não houve teste em navegador real desta versão. Na LG, validar tela cheia do contêiner, controle remoto, overlay, busca na barra e avanço entre faixas. Em caso de autoplay bloqueado, pressione Reproduzir.

## v0.5 — Design e legendas

- Controles SVG sem dependências externas: reprodução centralizada, botões circulares, foco visível, barra de progresso e cartão A seguir redesenhados. CSS com fallback sem blur e sem :has para webOS antigos.
- O botão CC aparece habilitado quando o catálogo informa uma URL oficial de legenda para o vídeo. O catálogo importa `subtitles.url` da resposta de download e mantém `subtitleUrl` junto à faixa. A preferência de ativação fica no navegador; o idioma inicial é o da própria versão do clipe. Não há tradução automática nem seleção entre idiomas de legenda nesta versão.
- O player carrega o WebVTT original diretamente da fonte (XHR/CORS) e associa um track local temporário ao vídeo, sem armazenar conteúdo no servidor. Se a fonte não disponibilizar legendas ou o navegador bloquear o carregamento, o vídeo continua normalmente. O cache de metadados é renovado.
- Sintaxe validada e IDs dos controles verificados; reprodução e legendas no webOS ainda não testadas nesta versão. A disponibilidade por clipe depende da fonte.

## v0.6 — Family Media

- Home com duas experiências: Músicas e Programas espirituais. Ajustes em tela separada acessível no cabeçalho; personalização de playlists também por botão na seção Músicas. O endereço e o localStorage existente foram preservados.
- Programas: matinais, Broadcasting, filmes/dramas e experiências/entrevistas. Busca local por título, idioma de vídeo, ordenação, seleção individual e fila sem repetição. Catálogo de programas separado do musical, carregado sob demanda com limite de subcategorias; pode ser parcial. Sem corte antecipado nos programas.
- `/api/programs?group=morning&lang=en` consulta referências públicas do catálogo de vídeos. Legenda portuguesa oferecida quando o identificador independente de idioma coincide e a duração das versões difere em no máximo 2 segundos. Isso não garante sincronização frase a frase. A opção padrão é inglês com CC português, não uma detecção garantida de áudio original. A preferência de CC é independente da seção de música. Nenhuma mídia é armazenada pelo projeto.
- Testes sintéticos: correspondência de chave/duração e rejeição de correspondências inválidas; sintaxe e IDs DOM. Endpoint real e layout no webOS não foram verificados nesta revisão. Relatórios, congressos, histórico e retomada ainda não foram implementados.

## v0.7 / v0.8 — Navegação e biblioteca pessoal

- Refinamento visual da home, navegação persistente, playlists com SVG, cards 16:9 com duração e status de CC.
- Histórico de programas salvo localmente por versão e idioma; salva posição aproximadamente a cada dez segundos, ao pausar, trocar de mídia e sair da página. Retoma após carregar metadados; marca como assistido no fim natural ou por comando manual. Recomeçar remove o progresso anterior.
- Home com até quatro programas em andamento e acesso ao histórico. Filtros da coleção: não assistidos, em andamento, assistidos, favoritos e com CC PT-BR. Barra de progresso nos cartões. Histórico limitado a 300 versões, tela mostra as 100 mais recentes; pode ser limpo em Ajustes.
- O histórico é local ao aparelho, não sincronizado entre TVs/celulares. Referências salvas podem expirar; nesse caso abra a coleção e atualize. Marcação de assistido é por versão/idioma, não compartilhada entre traduções. Músicas mantêm o comportamento anterior.
- Testes sintéticos de gravação, isolamento entre faixas e idiomas, retomada, conclusão e filtros passaram, além da validação de sintaxe/IDs. Ainda não foi testado na LG nesta versão.

## v0.9 — Resolução e ferramentas de estudo

- Catálogos de música e programas expõem as resoluções de vídeo publicadas pela fonte (240p a 2160p, quando existentes). Preferência padrão 480p, alterável em Ajustes. O botão de qualidade do player percorre as versões disponíveis; a troca preserva posição e intenção de pausa/reprodução após carregar os metadados. A seleção utiliza a maior resolução disponível que não excede a preferência ou a menor disponível se todas forem maiores. Em caso de erro de mídia, tenta a referência padrão antes de avançar. Não há adaptação automática à banda nem transcodificação.
- Programas espirituais: voltar/avançar 10 segundos e velocidade de 0,75×, 1×, 1,25×, 1,5×, 1,75× e 2×. Música permanece em 1×. Preferências locais persistidas. A disponibilidade e velocidade real dependem dos arquivos e do navegador webOS.
- Cache de catálogo musical invalidado para carregar as referências de resolução. Testes de sintaxe, IDs DOM, seleção e fallback de resolução, e fixtures de ambos os catálogos passaram. Troca de resolução, retomada e playbackRate ainda não verificados em navegador real; não há confirmação de que existam vídeos 4K. Legendas simultâneas em dois idiomas e controle remoto pelo celular ficam para próximas versões.

## v1.0 — Controle pelo celular

O player da TV pode ser controlado por um celular através de uma sessão privada, sem aplicativos nativos e sem hospedar mídia. O backend usa Pages Functions e um banco Cloudflare D1 exclusivo para sessões. O uso é opcional: sem a configuração, músicas e programas continuam funcionando e o pareamento mostra uma mensagem de configuração pendente.

### Configurar (uma vez)

1. No Cloudflare Dashboard, abra **Storage & databases → D1 SQL Database** e crie `family-media-remote`.
2. Abra o banco e, na aba **Console**, execute o conteúdo de [`remote-schema.sql`](./remote-schema.sql). Confirme que a tabela `remote_sessions` foi criada.
3. Em **Workers & Pages → module-family-music → Settings → Bindings → Add**, selecione **D1 database**, nome da variável `REMOTE_DB`, banco `family-media-remote`. Configure o ambiente de produção; preview é opcional e preferencialmente usa outro banco.
4. Salve e faça um novo deploy da branch `main` para aplicar o binding. Documentação oficial: https://developers.cloudflare.com/pages/functions/bindings/#d1-databases.
5. Na TV, abra a home, clique **Celular → Gerar código**. Escaneie o QR ou abra https://module-family-music.pages.dev/remote.html e digite o código de 12 caracteres. Confirme Conectar no telefone.

### Funcionalidade

- Pausar/reproduzir, anterior/próxima, parar, posição, CC, favorito, qualidade, modo tela cheia e ±10 segundos em programas. Escolher playlists musicais predefinidas. Volume do elemento HTML5 quando suportado, não volume físico nem energia da TV. A seleção individual de programas pelo celular ainda não existe.
- Estado atual e próxima faixa na tela do celular. Polling de ~2,5–3 segundos quando em primeiro plano; progresso atualizado periodicamente. Só funciona com a página na TV aberta e online; o webOS pode bloquear reprodução sem interação local ou suspender a página. O modo teatro CSS continua disponível quando Fullscreen API exigir gesto local.
- QR gerado no próprio navegador, sem serviço externo. Código aleatório de 12 caracteres, de uso único e válido por 10 minutos; sessão de até 4 horas. Tokens aleatórios de 192 bits, hashes SHA-256 no D1, sem credenciais no QR após pareamento. A TV mantém seu token em memória; recarregar exige novo pareamento. O telefone guarda seu token apenas na sessão do navegador. Encerrar remove a sessão. Sessões expiradas são removidas na próxima criação e ficam inacessíveis imediatamente ao expirar. Nenhuma URL de mídia ou histórico completo é enviada ao D1.
- Comandos aceitos por whitelist e consumidos uma única vez pela TV; um comando por vez. Não há garantia de execução se a rede falhar após consumo. A sessão não equivale a autenticação de conta. Em uso público amplo, configure rate limiting/controle de acesso para o endpoint de criação; o projeto é destinado a uso doméstico. Monitorar quotas de Pages Functions e D1.

### Testes

Sintaxe dos scripts, IDs DOM, whitelist de comandos, sanitização do estado e matriz QR comparada com implementação de referência passaram. SQL e integração D1/Cloudflare e pareamento real iPhone–LG não foram testados na conta de produção. Não houve criação automática de banco/binding na conta Cloudflare.

## v1.1 — Fila e busca pelo celular

O controle remoto tem três abas: Player, Fila e Buscar. A fila mostra a faixa atual, as já reproduzidas e as próximas, com paginação de 20 itens. É possível tocar uma faixa imediatamente, mover uma faixa futura para a próxima posição, subir/descer e remover faixas futuras sem interromper a reprodução atual. A revisão da fila é validada pela TV para rejeitar comandos atrasados.

A busca por título usa a biblioteca musical da TV e permite selecionar um idioma; `Todos os idiomas já carregados` busca somente nos catálogos disponíveis localmente. Uma busca por idioma específico pode carregar seu catálogo. Até 12 resultados são retornados por consulta; refine o título para encontrar outros. `Tocar a seguir` e `Fim da fila` acrescentam faixas compatíveis à fila musical em curso; `Tocar agora` substitui a fila. Programas espirituais não recebem músicas na fila por esta versão. No Multilíngue, as músicas acrescentadas manualmente ficam no ciclo atual; a composição automática continua valendo nos ciclos seguintes.

O protocolo utiliza o mesmo D1 e a mesma tabela `remote_sessions`; nenhuma migração é necessária. A TV envia somente metadados limitados (título, idioma, categoria e posição na fila), sem URLs de mídia. Comandos são validados por ação, revisão e índice. O aplicativo continua com polling; alterações chegam conforme a conexão. Recarregue TV e celular e faça novo pareamento após o deploy.

Testes de sintaxe, referências DOM, limites de metadados, validação de comandos, reordenação e rejeição de comandos obsoletos passaram em fixtures. Teste integrado em LG/iPhone ainda pendente.

## v1.2 — Idiomas independentes nos programas espirituais

A coleção e o player da TV permitem selecionar idioma do áudio e idioma da legenda separadamente: português (Brasil), inglês, espanhol, italiano, francês e alemão; a legenda também pode ficar desligada. Os mesmos seletores aparecem no controle remoto durante um programa. As preferências são salvas no aparelho da TV. A escolha de áudio na coleção determina o catálogo a carregar; no player, procura a versão correspondente do programa atual e das próximas faixas compatíveis da mesma coleção. Se a versão atual não existir, mantém a reprodução. Quando a duração difere em mais de dois segundos ou é desconhecida, a troca de idioma reinicia o vídeo; caso contrário, tenta manter a posição e pausa/reprodução. A escolha de legenda não reinicia o vídeo.

O áudio é o de uma versão oficial do vídeo, não uma faixa de áudio separada. As legendas são WebVTT oficiais; para idiomas diferentes do vídeo, a API exige a mesma chave independente de idioma e duração semelhante (tolerância de dois segundos). Isso não garante sincronização perfeita. Não há tradução automática, legendas simultâneas nem garantia de disponibilidade em todos os idiomas. Música mantém o comportamento anterior. Não exige alteração de D1.

Testes sintéticos de combinação de legendas, diferença de duração, desativação, troca de fontes e comandos remotos passaram. Sintaxe e referências DOM verificadas. Teste real em webOS/iPhone e cobertura do catálogo oficial ainda pendentes.

## v1.3 — Interface visual para TV

- Home com duas entradas principais, categorias em destaque, continuar assistindo e uma vitrine de programas com imagens oficiais quando disponíveis. Catálogo musical com cartões ilustrados e seção de clipes em destaque. Configurações e atualização manual do catálogo ficam em Ajustes.
- Player com ícones compactos, rótulos acessíveis e dicas ao receber foco. Menu Idiomas reúne seletores de áudio e legenda; menu Mais opções reúne resolução, velocidade, histórico, reinício, tela escura, créditos e parada conforme o conteúdo. O botão Voltar fecha o menu antes de sair da tela cheia. A ocultação automática fica suspensa enquanto um menu estiver aberto.
- Miniaturas vêm de metadados oficiais, com tentativa de correspondência por arquivo ou título único na coleção; quando indisponíveis, permanecem os cartões com ícones. Nenhum arquivo de imagem é hospedado pelo projeto. A atualização de catálogo foi versionada para receber as novas referências de arte.
- Validados sintaxe JavaScript, IDs/referências DOM e seleção de arte por categoria. A disponibilidade real das imagens, a renderização visual e a navegação em webOS precisam ser verificadas no aparelho. Nenhuma alteração de configuração no Cloudflare D1.

## v1.4 — Biblioteca familiar sincronizada (opcional)

Sincroniza favoritos oficiais, playlists personalizadas e histórico dos programas (incluindo posição e assistidos) entre aparelhos que abrirem o Family Media principal. O controle remoto temporário continua independente. Nenhum arquivo de mídia é enviado; o histórico contém referências HTTPS oficiais, título e progresso. Catálogos locais, arquivos pessoais, volume e demais preferências ficam no dispositivo.

### Ativação no Cloudflare (uma única vez)

No banco D1 `family-media-remote` já usado pelo projeto, abra Console e execute o conteúdo de [`family-sync-schema.sql`](./family-sync-schema.sql). A tabela `family_profiles` é nova e independente de `remote_sessions`; não é preciso recriar o banco nem alterar o binding `REMOTE_DB`. Após o deploy, em **Ajustes → Biblioteca familiar → Criar biblioteca familiar**, confirme o envio dos dados. Em **Conectar outro aparelho**, escaneie o QR Code ou copie a chave privada para o outro aparelho e confirme a conexão. O QR abre o aplicativo principal, não a página de controle remoto. O fragmento com a chave é removido da URL quando possível.

### Comportamento e segurança

- Dados são mesclados no primeiro vínculo. Sincronizações subsequentes comparam a versão base, a biblioteca local e a remota para preservar inclusões/exclusões e mudanças concorrentes; para duas alterações do mesmo histórico, vence a mais recente pela hora informada pelo aparelho. A revisão D1 impede sobrescrever silenciosamente uma atualização de outro aparelho. Conflitos de exclusão versus alteração simultânea de um registro de histórico preservam a alteração.
- O aplicativo sincroniza periodicamente enquanto aberto (aproximadamente a cada 30 segundos, sujeito a suspensão pelo navegador), e permite sincronização manual. Sem conexão, continua local e tenta posteriormente. Limites de nuvem: 2.000 favoritos oficiais, 100 playlists personalizadas, 300 registros de histórico e até 450.000 caracteres por solicitação; favoritos de arquivos locais não são enviados. Favoritos em outros idiomas são carregados sob demanda ao abrir a playlist.
- Chave aleatória de 192 bits, armazenada localmente e validada pelo hash SHA-256 no D1. Não há cadastro de conta, recuperação de chave ou revogação individual nesta versão. Quem tiver a chave pode ler, alterar ou excluir a biblioteca: mantenha-a privada. Desvincular preserva dados locais e não revoga a chave; excluir a biblioteca da nuvem encerra o acesso compartilhado e preserva os dados locais dos aparelhos. A biblioteca na nuvem permanece até exclusão. Dados são protegidos pelo acesso por chave, mas não têm criptografia ponta a ponta. Para exposição pública ampla, configure proteção/rate limiting no endpoint de criação.
- Testes sintéticos da mesclagem concorrente, exclusões, seleção do histórico mais recente, compatibilidade entre serialização cliente/servidor, exclusão de referências pessoais e sintaxe/IDs passaram. A migração D1 e o teste ponta a ponta entre LG e iPhone ainda precisam ser feitos no ambiente real.


## v1.4.1 — Minha casa: controle familiar permanente

Execute `family-devices-schema.sql` no console do D1 `family-media-remote`, depois de `family-sync-schema.sql` (a tabela `family_profiles` deve existir). O binding `REMOTE_DB` permanece igual; pareamento individual e biblioteca familiar continuam independentes. Nenhum banco novo é necessário.

1. Conecte cada dispositivo desejado à mesma biblioteca familiar em Ajustes.
2. Abra Minha casa pelo ícone de casa no cabeçalho (ou pelo atalho no controle remoto).
3. No aparelho a ser controlado, escolha nome/tipo, marque **Permitir controle pela família** e salve. O controle é desativado por padrão. O celular que controla os outros não precisa autorizar a própria reprodução.
4. Escolha um aparelho online e use os comandos de reprodução, busca de posição, volume do player, favoritos, legendas, tela cheia e idioma nos programas, ou inicie uma playlist. As ações coletivas exigem confirmação e incluem reproduzir, pausar, parar e iniciar uma playlist em todos os autorizados online. Não há sincronismo de áudio entre aparelhos.
5. Para continuar uma mídia oficial em outro aparelho, selecione o destino, escolha a origem e confirme. A TV de destino procura a mesma referência e idioma no catálogo; tenta retomar a posição, reiniciando programas cuja duração não corresponde. A origem não é interrompida automaticamente. Confira o destino antes de pará-la. Arquivos pessoais não podem ser transferidos; só é compartilhada a referência de identificação oficial, nunca uma URL de mídia.

### Segurança e limites

- A chave da biblioteca autoriza os membros a controlar dispositivos que deram consentimento local. Uma credencial aleatória separada autentica o registro/heartbeat de cada dispositivo; apenas seu hash é armazenado no D1. Nenhum membro recebe a credencial de outro aparelho. Quem possui a chave familiar continua podendo acessar a biblioteca; não há papéis individuais.
- Desmarcar a permissão e salvar bloqueia a execução imediatamente no dispositivo e limpa os comandos pendentes no servidor quando a conexão estiver disponível. Dispositivos autorizados compartilham nome, tipo, título da mídia e estado de reprodução. A visibilidade/controle requer o aplicativo aberto e ativo; após 30 segundos sem heartbeat, o aparelho fica offline. Os registros ficam até sete dias visíveis, com limpeza ao cadastrar outro; desvincular solicita remoção e excluir a biblioteca revoga o acesso e tenta remover os registros associados.
- Cada aparelho consulta comandos aproximadamente a cada 4,5–8 segundos enquanto ativo; a central aberta consulta a lista a cada 4 segundos. Comandos pendentes expiram em 20 segundos, são consumidos no máximo uma vez e podem falhar por rede, suspensão do navegador ou bloqueio de reprodução automática. Enviado não significa executado. Comandos coletivos podem alcançar apenas parte dos aparelhos (a interface informa a quantidade). Não liga aparelhos desligados nem controla volume físico.
- A fila e a pesquisa avançada continuam na página de controle remoto com pareamento individual; esta versão da central cobre os comandos básicos e retomada individual. Limite de 30 aparelhos por biblioteca. O polling adicional consome requisições Pages Functions e operações D1.

Testes: sintaxe dos scripts e referências DOM; validação de comandos/IDs de mídia; fixtures SQLite para isolamento entre famílias, filtro online/autorizado, exclusão de comandos pendentes, consumo único, revogação e upsert. Não houve teste ponta a ponta em D1 de produção, webOS ou iPhone; a migração SQL deve ser executada e o resultado verificado nesses aparelhos.


## v1.5 — Rotinas familiares

A home tem a seção **Rotinas da família**, com quatro modelos editáveis, inicialmente sem horários ativos:

| Rotina | Conteúdo | Volume inicial | Limite de duração |
| --- | --- | --- | --- |
| Bom dia | Adoração matinal em inglês com CC em português quando disponível | 45% | Sem temporizador (um programa) |
| Momento infantil | Vídeos musicais infantis | 35% | 30 min |
| Adoração em família | Filmes e dramas em português | 45% | 60 min |
| Hora de dormir | Instrumentais/áudio suave | 20% | 30 min |

Em **Personalizar**, crie, edite, exclua e execute até 20 rotinas. Escolha playlist ou coleção espiritual, volume do player, temporizador (15/30/45/60/90/120 min ou desativado), destino local, aparelho específico autorizado ou todos autorizados. Programas têm seleção independente de idioma de áudio e legenda; escolhem o primeiro vídeo ainda não marcado como assistido entre os mais recentes, ou o mais recente se todos estiverem assistidos. Uma rotina de programa reproduz um único vídeo, enquanto a musical usa repetição contínua até o temporizador ou parada manual. Volume e idiomas passam a ser preferências atuais do aparelho de reprodução. A central Minha casa também tem atalho para as rotinas.

O envio remoto usa um único comando validado no endpoint `family-devices` e as tabelas da v1.4.1. **Nenhuma tabela, binding ou configuração Cloudflare adicional** é necessária. Rotinas locais funcionam sem biblioteca familiar; destinos remotos dependem da biblioteca e do consentimento de cada aparelho. Destino remoto fica associado à biblioteca em que foi escolhido. Não são enviadas URLs nem mídia.

### Horários

- Ative explicitamente um horário e selecione todos os dias, dias úteis ou fim de semana. O horário é o do navegador que guarda a rotina. Rotinas e horários são armazenados localmente, não sincronizados na biblioteca nesta versão.
- O navegador verifica a cada 15 segundos enquanto visível, com tolerância de 90 segundos a partir do horário. Registra a data antes de disparar, inclusive se a execução falhar, para evitar repetir a mesma rotina no dia. A checagem local é de melhor esforço entre abas: use apenas um navegador/aba como responsável por cada agendamento remoto; não há trava distribuída.
- Por padrão não substitui mídia carregada (mesmo pausada) ou outra rotina em preparação. A substituição pode ser autorizada explicitamente na edição. Uma execução manual local permite confirmação para substituir. Não há repetição automática de um disparo que perdeu a janela, falhou ou encontrou o destino ocupado.
- Não liga a TV nem funciona com o navegador fechado ou suspenso. A reprodução automática depende das permissões e limitações do navegador; comandos remotos precisam de aparelho online, com Family Media aberto e autorização ativa. O temporizador para o player, não desliga fisicamente o aparelho. Não é um serviço de agendamento em nuvem.

Testes sintéticos: validação de comando individual/coletivo, fontes oficiais permitidas, volume, idiomas, calendário de dias úteis/fim de semana, janela de disparo, deduplicação diária, sintaxe JavaScript e referências DOM. O funcionamento ponta a ponta no D1/webOS/iPhone e a reprodução real no horário continuam pendentes de teste no aparelho.


## v1.6 — Aplicativo instalável (PWA)

O Family Media agora possui manifesto, nome e ícones PNG próprios (180, 192 e 512 px), abertura independente (`standalone`) e atalhos de instalação para Minha casa, Rotinas, Programas e Controle remoto, quando suportados pelo sistema. A interface do navegador e a experiência da LG permanecem disponíveis; não é preciso reinstalar na TV nem alterar D1, bindings ou Cloudflare Pages.

### Instalar no celular
- **iPhone:** abra o endereço principal no Safari, Compartilhar → Adicionar à Tela de Início → Abrir como App da Web (se exibido) → Adicionar. Abra o ícone Family Media.
- **Android:** abra no Chrome, use Ajustes → Family Media no celular → Instalar (quando o navegador oferecer) ou o menu Instalar app/Adicionar à tela inicial.
- A instalação cria um app principal. Minha casa e o controle remoto estão acessíveis pelo app; o sistema pode mostrar atalhos extras conforme suporte.
- Alguns navegadores, especialmente no iOS, podem separar o armazenamento do app instalado do navegador. Conecte novamente a biblioteca familiar se necessário. O pareamento individual continua temporário.

### Cache e atualizações
O service worker usa rede primeiro e fallback apenas para a interface pública (HTML principal/remoto, scripts estáticos, manifesto e ícones), com lista explícita de rotas. Não intercepta API, POST, mídia externa, URLs com credenciais ou requisições Range. Dados da biblioteca permanecem no armazenamento local e D1 conforme versões anteriores; o cache não contém respostas personalizadas. Sem internet, a interface previamente instalada pode abrir; catálogo novo, vídeos, músicas remotas, legendas e comandos dependem de rede. Nenhum vídeo é baixado para reprodução offline. Navegadores de TV identificados pelo user agent não registram o worker.

Quando uma nova versão do worker estiver aguardando, aparece Atualizar aplicativo. A atualização explícita avisa sobre interrupção da reprodução/pareamento temporário; o worker não usa skipWaiting automático. Ao alterar a versão da interface futuramente, incremente o identificador de cache e versões dos assets. O app não executa rotinas com a página fechada e não ganha permissão para ligar a TV por ser instalável.

Testes estáticos: manifesto e ícones, rotas dos atalhos, sintaxe e referências DOM, política de cache (somente GET públicos permitidos, sem APIs/Range/URLs externas). Instalação real no iOS/Android, cache em modo avião, atualização e regressão webOS dependem de teste no ambiente publicado.


## v1.6.1 — Reproduzir em

No celular, tocar um cartão de programa, clipe em destaque, histórico ou item da biblioteca abre o seletor de destino, com **Este aparelho** e os aparelhos autorizados online na mesma biblioteca familiar. A TV mantém o fluxo de reprodução direta pelo catálogo. O player possui um botão explícito **Reproduzir em** também durante a reprodução. Não é necessário que o celular esteja registrado como aparelho receptor.

A seleção local conserva a fila original do catálogo. A seleção remota envia a referência oficial de uma única mídia, idioma e posição, modo áudio/vídeo e preferência de legenda; o destino consulta seu próprio catálogo. Se já estiver tocando, a origem pode ser pausada somente após o destino confirmar a reprodução da mesma mídia com identificador único do envio, posição compatível e duração correspondente. Fechar o seletor ou mudar de mídia cancela a espera pela confirmação, não o comando já enviado. Se o destino não confirmar em aproximadamente um minuto, ou precisar reiniciar por incompatibilidade, a origem permanece. Reprodução automática pode ser bloqueada pelo navegador. Arquivos locais não são transferidos; o seletor permite reprodução local mesmo sem biblioteca vinculada.

Sem novas tabelas ou bindings. O cache PWA foi versionado para v1.6.1. Testes sintéticos da validação do comando individual, bloqueio de destino coletivo/IDs não oficiais, identificação do recibo e sintaxe/referências DOM; confirmação real entre iPhone e LG ainda depende de teste no ambiente publicado.


## v1.6.2 — Versão visível e atualização forçada do PWA

O rodapé global do aplicativo principal e do controle remoto informa a versão efetivamente carregada, e oferece **Forçar atualização**. O mesmo botão fica sempre disponível em Ajustes, mesmo sem service worker aguardando ativação, inclusive em navegadores de TV. A ação consulta `version.json` diretamente, tenta atualizar/ativar o worker se houver suporte e navega para a mesma página com parâmetro de atualização que não é interceptado pelo cache de interface. Depois de carregar, remove o parâmetro e informa se a versão carregada corresponde à publicação consultada.

Não limpa localStorage, sessionStorage (exceto marcador transitório da própria atualização), dados da biblioteca, preferências, rotinas ou histórico. O recarregamento pode interromper a reprodução e o pareamento temporário; exige confirmação. Sem acesso à versão publicada, mostra erro e mantém a página. O cache público foi versionado novamente; as regras `_headers` pedem revalidação do shell/worker e não armazenamento da resposta do arquivo de versão. Em cada futura release, atualizar o metadado de versão e o rodapé nas duas páginas, `version.json`, nome do cache e versão do script PWA. Não há migração D1.

Testes estáticos: consistência de versões, sintaxe, referências DOM e política do worker para ignorar navegação de atualização e consulta de versão. Recarregamento e atualização real em PWA instalado no iPhone/webOS ainda dependem do teste após deploy.


## v1.6.3 — Miniplayer remoto no celular

A barra inferior persistente aparece no aplicativo principal em celulares/tablets vinculados à biblioteca familiar, inclusive enquanto navegam no catálogo. Inicialmente prioriza projetor online (tipo ou nome), depois TV ou outro aparelho autorizado online; lembra o alvo escolhido no navegador, por biblioteca. Enviar mídia com Reproduzir em seleciona automaticamente o destino. Se o alvo escolhido ficar offline, mostra seu estado sem mudar silenciosamente o aparelho controlado. Toque na barra para escolher outro aparelho, buscar posição, mudar volume, avançar/voltar dez segundos em programas, alternar legendas, tela cheia e parar; o botão Controle completo abre Minha casa no aparelho selecionado. A barra mantém anterior/play-pause/próxima e progresso. A lista de aparelhos reaproveita a consulta existente, aproximadamente a cada 4 s com reprodução/controle aberto e 12 s quando ocioso, somente com página visível. Comandos continuam sujeitos à autorização, presença online e fila pendente; não há confirmação de execução instantânea nem controle com aplicativo fechado. TV/projetor não recebem essa barra no navegador identificado como Smart TV. Sem migração D1. Versão e cache atualizados. Testes de sintaxe, IDs e seleção de destino; teste real no iPhone/projetor ainda pendente.


## v1.7.0 — Transições inteligentes

Em Ajustes, escolha transições desligadas, 1, 2 (padrão) ou 4 segundos e preparação antecipada de áudio. O menu Mais opções do player musical também alterna o fade. Rampas suaves de volume no início de músicas novas e antes da passagem para outra música respeitam o volume configurado e a duração do conteúdo. Não aplicam a programas espirituais, congressos, audiodescrição ou mídia de outras categorias. Não cortam partes adicionais: o ajuste existente de pular final dos clipes permanece independente. Retomada, troca de qualidade e envio com posição não recebem fade de entrada. O volume informado aos controles remotos continua sendo o configurado, não o valor momentâneo da rampa.

Quando a próxima mídia oficial será reproduzida em áudio, tenta carregar antecipadamente uma única faixa nos últimos 15 segundos e reaproveita o elemento de áudio se estiver pronto. Nunca reproduz dois áudios simultaneamente, nem prepara segundo vídeo. Se a preparação não estiver pronta, usa carregamento normal; pode ser desativada e respeita economia de dados quando informada pelo navegador. A indicação Próximo áudio preparado depende do evento canplay. Não salva mídia em Cache Storage. No iOS, não troca o elemento de áudio para evitar restrições de reprodução; o volume programático pode ser ignorado. Não é crossfade simultâneo nem reprodução gapless garantida. Nenhum SQL novo. Versão/cache atualizados.

Testes estáticos e simulados: curva de fade, limite para clipes curtos, proteção de programas, sintaxe, IDs e consistência de versão. Teste real de reprodução no projetor, LG e iOS ainda pendente.


## v1.8.0 — Legendas bilíngues

Nos programas espirituais, abra Áudio e legendas no player ou os filtros do catálogo. Escolha a legenda principal e a segunda legenda (desativada por padrão). A primeira fica acima da segunda, quando ambas têm texto no mesmo instante. Os tempos WebVTT originais são combinados em uma única faixa nativa; quando só um idioma tem texto, exibe apenas esse. Não há tradução automática. A segunda legenda usa a mesma correspondência de vídeo/idioma e duração do catálogo oficial. Se a segunda estiver indisponível, mantém a principal; se apenas a segunda estiver disponível, mostra essa. Desligar a legenda principal desliga ambas; idiomas iguais não duplicam texto. O modo de uma legenda conserva o WebVTT original. No modo bilíngue são removidas marcações de estilo/posicionamento individuais para juntar os textos. Enviar por Reproduzir em inclui a preferência secundária; o controle remoto individual e a central ainda ajustam apenas o idioma principal nesta versão. Sem alteração D1. Testes sintéticos de parsing, sobreposição temporal, fallback e versão; renderização real na LG/projetor/iPhone ainda não verificada.


## v1.9.0 — Modo aprendizado: transcrição interativa

Em programas espirituais, toque Estudar idiomas no player. Abre um painel abaixo do vídeo, fora da tela cheia, com transcrição oficial navegável, idioma de estudo e tradução independentes da legenda nativa. Por padrão, usa o idioma do áudio e português (ou inglês para áudio em português, respeitando a legenda principal selecionada quando diferente). Selecione um trecho para reproduzir a partir de seu início; Anterior/Próximo navegam por trechos WebVTT, Repetir trecho ativa um loop até desativar. A tradução associa intervalos sobrepostos de arquivos oficiais; não é tradução automática nem alinhamento perfeito frase a frase. A transcrição principal é necessária; falta de tradução não impede estudo. O painel acompanha a reprodução e pode ocultar tradução ou desligar o acompanhamento. Paginação de 40 trechos para TVs. Fechar painel, trocar mídia ou entrar em tela cheia encerra estudo/loop; preferências normais, legendas, histórico e fila permanecem. Repetição tem precisão limitada por seek e eventos do navegador. Sem SQL novo. Pausa automática, níveis de imersão, transcrição remota e vocabulário são versões posteriores. Testes sintéticos de intervalos, navegação e loop; teste real no projetor/LG/iPhone pendente.


## v1.9.1 — Legendas legíveis e treino de compreensão

No modo bilíngue, duas camadas HTML independentes sobre o vídeo exibem a legenda principal amarela no alto e a secundária branca embaixo, com fundo escuro. Cada uma segue os tempos originais; a legenda única mantém a faixa nativa. A posição inferior sobe enquanto os controles de tela cheia estão visíveis. O modo estudo inicia pausado, esconde texto/tradução e legendas na imagem, oferece Ouvir trecho com pausa automática no fim, revelar texto/tradução separadamente, próximo/anterior, repetição e velocidade temporária. Transcrição completa fica recolhida. Ao fechar, restaura legendas e velocidade anterior. Sem SQL novo. Teste real de layout, precisão de pausa e legibilidade em LG/projetor pendente.


## v1.9.2 — Legendas bilíngues musicais

O menu Idiomas em clipes, vídeos infantis e cânticos oficiais elegíveis oferece legenda superior (idioma cantado por padrão) e inferior independente, com japonês e coreano além dos seis idiomas já usados nos programas. A segunda vem desligada; a preferência de CC das músicas é preservada. A exibição dupla usa as mesmas camadas amarela superior e branca inferior. A API de catálogo aceita consulta pontual de legenda por ID numérico de publicação/track em osg, pkon, pksjj e sjjm; não faz associação por título. Para outra versão, exige duração positiva da faixa de legenda e diferença de até 1,5 s da duração real do vídeo. Duração semelhante não garante sincronização perfeita em todas as gravações. Falta de correspondência ou de VTT mantém a legenda disponível. A legenda única original mantém o fluxo nativo. Não gera tradução nem associa letras de MP3 a vídeos; mídia apenas de áudio, Libras, audiodescrição, congressos e IDs ambíguos não entram no modo bilíngue. Envio via Reproduzir em preserva as preferências de música. Sem migração D1. Teste real do catálogo, disponibilidade de VTT e renderização no projetor ainda pendente.


## v1.9.3 — Correção do miniplayer remoto no celular

O miniplayer foi movido para fora do main, diretamente para o body, com posição fixa e compensação da borda inferior da visualViewport (quando disponível), incluindo safe-area do iOS. Recalcula ao rolar, redimensionar, girar ou alterar a altura da barra. Só aparece com informação atual de aparelho autorizado, online, diferente do próprio dispositivo e mídia carregada (tocando ou pausada). Não aparece durante busca, quando o aparelho está ocioso/offline, falha de consulta ou tela cheia local. O espaço inferior adicional também só existe quando a barra aparece. A consulta de presença continua em segundo plano enquanto o app está aberto e visível, para detectar início de reprodução. Preserva destino fixado, sem troca silenciosa; seleção inicial considera apenas aparelhos com mídia carregada, priorizando projetor. Minha casa continua disponível para controlar/selecionar aparelhos ociosos. Sem mudança D1. Validação real do posicionamento no iPhone ainda necessária.


## v1.9.4 — Correção de legendas musicais com idiomas iguais

Quando idioma cantado e tradução resolvem para o mesmo idioma, as duas opções continuam salvas, mas só uma legenda é solicitada e exibida, na parte inferior, pelo mesmo renderizador HTML do modo bilíngue. Não alterna mais para faixa nativa nesse caso. Ao mudar para música em outro idioma, a dupla reaparece automaticamente quando disponível. A legenda única de músicas oficiais elegíveis também usa a camada inferior; a legenda única de programas permanece nativa. Se o VTT original falhar, tenta a consulta oficial pontual mantendo as proteções de ID e duração. O player informa quando há idiomas iguais ou falta de legenda. Sem migração D1. Testes sintéticos de deduplicação, mudança de idioma e exibição única; validação real no projetor pendente.


## v1.9.5 — Controle bilíngue e estudo no celular

No miniplayer familiar expandido, Áudio e legendas permite configurar as duas legendas, tamanho e posição das legendas duplas e aplicar ao aparelho. Estudar no celular aparece em programas com referência oficial, carrega as legendas oficiais da versão em reprodução e acompanha aproximadamente a posição do aparelho (consultas periódicas, extrapolação limitada). Permite mostrar texto/tradução, navegar por trechos, ouvir uma vez com pausa ou repetir em loop no destino. O destino executa o trecho localmente e dispõe de botão para encerrar repetição. Fechar o painel no celular não encerra o loop remoto; use Parar repetição ou o botão no destino. Comandos novos são individuais, autorizados e vinculados ao identificador aleatório da sessão de mídia, evitando aplicação em vídeo trocado. Legenda única nativa pode não respeitar tamanho em alguns navegadores; layout controla as camadas duplas. Atualizar ambos os aparelhos. Não há nova tabela D1. Sincronização e tempos de execução dependem de polling, disponibilidade das legendas e seek do navegador. Testes sintéticos e validação estática; teste real em iPhone e projetor pendente.


## v1.9.6 — Reprodução contínua mais robusta

Em Smart TVs identificadas pelo navegador, desativa o segundo elemento de áudio para preparação antecipada. Em todos os aparelhos, a preparação antecipada passa a ocorrer somente de áudio para áudio (não durante vídeo). Isso evita disputa por recursos de mídia em aparelhos com decodificador limitado. Mantém fades sequenciais, legendas, aviso de próxima faixa e fila. O monitor de reprodução de músicas oficiais em TV/desktop visível distingue pausa solicitada pelo player, controle remoto ou transferência, de interrupção inesperada. Atualiza o estado de pausa, tenta retomar após 5 s de pausa inesperada ou 18 s sem progresso, recarrega na posição atual se necessário e pode avançar após falha persistente, com limite de três saltos consecutivos sem progresso. Não tenta contornar bloqueio explícito de autoplay, não reinicia mídia pausada pelo usuário, não atua em programas/estudo ou página oculta. O navegador pode não distinguir pausas externas por hardware das interrupções em TV; o botão de pausa do app é respeitado. Sem migração D1. A hipótese de disputa de recursos precisa ser validada no aparelho real; testes simulados não reproduzem o decodificador da LG.


## v1.9.7 — Revisão de estabilidade pré-2.0

Sem novas funcionalidades. Atualização do catálogo valida o lote antes de remover referências oficiais do idioma; lotes incompletos são mesclados e não marcam a atualização como completa. Preferências/histórico inválidos não impedem a inicialização. Recuperação de mídia preserva a intenção de pausa mesmo durante troca de fonte/qualidade; contadores de falha só zeram após progresso sustentado ou avanço normal. Eventos de duração posteriores não restauram a velocidade padrão durante estudo. Busca temporal de legendas usa índice de máximos de fim (preserva trechos sobrepostos); transcrição remota evita reescrever a interface a cada tick sem alteração e libera requisições finalizadas. Respostas parciais de programas não ficam em cache HTTP. Service worker valida a versão do shell na instalação e não substitui o shell offline de sua própria release por HTML de outra versão. Cache e rodapé atualizados. Sem alteração D1. Auditoria estática e testes simulados de regressão; reprodução prolongada em webOS, rede real e D1 de produção ainda não testados.


## v1.9.8 — Interface compacta no iPhone

A área segura superior passa a ser considerada no app e no controle remoto. No player local de celulares até 650 px, programas exibem voltar 10 s / play-pause / avançar 10 s; músicas mantêm anterior / play-pause / próxima. Idioma, Reproduzir em, Mais opções e tela cheia ficam em uma linha de ícones; favoritos, CC, estudo e navegação da fila de programas ficam em Mais opções. Menus abrem abaixo da barra e título/status ocupam menos espaço. TV e modo tela cheia mantêm o layout de controles anterior. Versão e cache atualizados, sem alteração D1. Validação visual em iPhone real pendente.

### Próxima etapa proposta — áudio offline

Ainda não implementado: download explícito de MP3 públicos oficiais para armazenamento local (IndexedDB ou cache de mídia dedicado, separado do shell); catálogo local de downloads com tamanho, remoção e reprodução sem rede, seleção de playlists e prioridade a áudio. Validar CORS, armazenamento, reprodução/seek, suspensão em segundo plano e persistência no PWA iOS antes de liberar. Sem proxy de arquivos, armazenamento de mídia no Cloudflare ou redistribuição. Dados do navegador podem ser removidos pelo sistema. Referências: https://webkit.org/blog/14403/updates-to-storage-policy/ e https://www.jw.org/pt/termos-de-uso/.


## v1.9.9 — Áudio offline (primeira versão)

Abra Downloads em Início/Músicas, ou Baixar áudio em Mais opções do player. Selecione músicas do catálogo, favoritas, fila atual ou playlist personalizada (somente referências com MP3 oficial disponível). Cada lote tem até 100 faixas; download sequencial com progresso, cancelamento e confirmação de Wi-Fi (não há detecção confiável no iOS). Arquivo máximo 40 MiB; valida URL HTTPS da CDN oficial, resposta completa legível por CORS e assinatura MP3. Sem proxy ou fallback que contorne CORS. IndexedDB separado com metadados e blobs gravados na mesma transação; remoção individual/total, reprodução individual/tudo/aleatória. Fila offline usa apenas arquivos locais; um objeto URL por faixa, liberado ao mudar de mídia. Não transmite arquivos, não inclui blobs em sincronização familiar ou cache de shell. Cache de interface inclui o novo módulo; atualização preserva a base de downloads. Solicita persistência quando disponível; o iOS pode remover arquivos ou bloquear autoplay da próxima faixa. Media Session quando suportada para controles na tela bloqueada. Atualizar e abrir conectado antes de sair; testar em modo avião. Não inclui download de vídeo nem conversão de clipes sem MP3, download automático/background ou garantia de execução com tela bloqueada. Uso pessoal, não comercial; observar termos da fonte. Sem mudança D1. Testes simulados; CORS e reprodução real no iOS ainda precisam ser conferidos.


## v2.0.0 — Estudo em família (primeira função)

Nova aba Estudo e atalho no Início, com foco em TV: cartões grandes, navegação direcional e sessão guiada de quatro etapas (leitura oficial, conversa, aplicação e conclusão). Texto diário abre a página inicial oficial da Biblioteca On-line; reuniões abrem o índice semanal oficial por ano/semana ISO, com seleção de semana e marcações independentes para Vida e Ministério e A Sentinela. As marcações são locais, por data/semana, não entram na sincronização familiar. Ao abrir leitura externa, usa a mesma aba, preserva contexto de retorno por fragmento e sessionStorage e avisa se houver reprodução em curso. Use Voltar do navegador para retornar. Não incorpora, extrai, hospeda ou modifica as publicações; a leitura em si ocorre no site oficial, com o tamanho e controles oferecidos pelo navegador. Sessão guiada usa perguntas genéricas autorais, não comentários gerados sobre o texto do dia. A consulta oficial requer internet; disponibilidade de navegação externa/retorno depende do navegador da TV. Sem mudança D1; downloads preservados. Validação estática e testes simulados de calendário e navegação, sem teste real em webOS. Referências: https://www.jw.org/pt/termos-de-uso/ e https://wol.jw.org/pt/wol/h/r5/lp-t.


## v2.0.1 — Leitor EPUB experimental para TV

Em Estudo, baixe o texto diário do ano atual/próximo pela consulta de links oficiais ou importe um EPUB local. O endpoint devolve somente o link público; o arquivo é buscado diretamente pelo navegador e nunca enviado ao servidor. O leitor local extrai texto em ordem do spine, com títulos e parágrafos, sem executar HTML/scripts ou carregar imagens externas. EPUBs sem DRM até 20 MiB, limites de expansão ZIP e texto; JSZip 3.10.1 vendorizado com licença. Biblioteca local IndexedDB (até oito publicações), retomada por seção e posição, letras ajustáveis, seção anterior/próxima, rolagem de página, lista de seções e busca conservadora por cabeçalhos de data em português para o ano da publicação. Concluir leitura marca o dia. Não há imagens, referências interativas, alinhamento pergunta/parágrafo da Sentinela, sincronização entre aparelhos nem conversão de JWPUB/PDF. Se o servidor não permitir CORS, use importação manual; alguns navegadores de TV não oferecem seletor local. Nenhuma publicação é incluída no repositório ou redistribuída. O leitor genérico é para arquivos pessoais obtidos legalmente. Testes com EPUB sintético/guardas, ainda não validado com o EPUB real de 2026 nem em webOS. Termos: https://www.jw.org/pt/termos-de-uso/.


## v2.0.2 — Texto diário em RTF

O catálogo oficial es26/T consultado em 10/12/2026 não oferece EPUB. A consulta automática usa os RTFs oficiais mensais (faixa e nome exatos). Próximo mês inclui virada de ano; leitor local preserva texto/Unicode, parágrafos e datas; importação manual EPUB/RTF. Limite 2 MiB por RTF, 24 publicações, ID estável por mês. Sem proxy nem armazenamento no servidor. Erros de catálogo, download e parser separados. Testes sintéticos, catálogo oficial verificado; arquivo real e CORS do navegador ainda não validados.


## v2.0.3 — Alternativa de download manual de RTF

Quando o catálogo oficial retorna a URL, mas a transferência CORS ou a leitura do arquivo falha, o link oficial validado aparece com ações de abrir no navegador e importar o arquivo salvo. A abertura é acionada por clique explícito; não há proxy, cópia no servidor ou promessa de contornar CORS. A importação no iPhone depende de salvar o RTF em Arquivos e selecionar o arquivo; em TVs, depende do seletor de arquivos. O erro observado em iOS é compatível com CORS, mas os cabeçalhos da CDN não foram verificados no ambiente de teste. O download automático continua disponível quando permitido pela origem.


### Diagnóstico de processamento no Cloudflare (v2.0.3)

`/api/study-publication?year=2026&month=12&diagnostic=1` testa o download oficial e o parser RTF no servidor, limitado a 2 MiB. Retorna apenas status HTTP, cabeçalho CORS, tipo, tamanho e contagens de seções/datas. Não retorna o texto, não armazena a publicação, não segue redirecionamentos e não aceita URLs arbitrárias. O leitor do navegador continua inalterado. Teste sintético aprovado; validar com a origem após deploy. A decisão de disponibilizar o conteúdo no app depende da autorização aplicável.


## v2.0.4 — Leitura privada experimental, desativada por padrão

A consulta pública continua retornando somente metadados e diagnóstico. O diagnóstico informa missingDays e duplicateDays, sem retornar texto. Preparado fluxo privado para o texto do dia (não o arquivo mensal), condicionado à autorização aplicável e configuração explícita do proprietário. Para uma utilização autorizada, a variável secreta STUDY_PRIVATE_FAMILY_SHA256 no Cloudflare Pages deve conter o hash SHA-256 da biblioteca familiar específica (Estudo > Configuração da leitura privada > Copiar identificador). Sem essa variável, POST é recusado antes de consultar a origem. A chave familiar é transmitida somente em Authorization no mesmo domínio; o servidor verifica o hash fixado, a existência do perfil no D1, a origem e a data atual UTC-3. Não há endpoint público de conteúdo, armazenamento de publicações no servidor, cache da resposta, sincronização de texto, nem download em lote. O cliente prioriza leitura local existente, e só em caso de ausência consulta a leitura privada, com arquivo manual como alternativa. O conteúdo privado é exibido apenas em memória e limpo ao fechar. A autorização para disponibilização privada via servidor não foi confirmada nos termos do JW.ORG; não habilitar até verificá-la. Sem nova tabela D1. Testes simulados e validação sintática; a ativação e o funcionamento em produção dependem da configuração/autorização e de testes no aparelho.


## v2.0.5 — Arquitetura multifamiliar de leitura

Substitui a configuração STUDY_PRIVATE_FAMILY_SHA256 da versão anterior (obsoleta, não configurar). Cada biblioteca familiar criada normalmente tem uma chave independente. O endpoint verifica a chave fornecida contra o registro existente em family_profiles; não aceita chaves inexistentes/excluídas, URLs arbitrárias ou datas diferentes de hoje (UTC-3). Não há cadastro manual no Cloudflare por família, nova tabela ou troca de chaves entre famílias. O leitor continua priorizando arquivos locais, não sincroniza publicações e limpa o texto ao fechar ou desvincular. O acesso online permanece desativado por padrão: somente se houver autorização aplicável para esse tipo de disponibilização, o administrador pode habilitar uma vez a opção global STUDY_CLOUD_AUTHORIZED=true. Os termos oficiais restringem distribuição via aplicativos; não assumir que autenticação, acesso familiar ou processamento transitório concedem permissão. O GET público continua fornecendo somente metadados e diagnóstico. Testes sintáticos e simulações de duas bibliotecas independentes, exclusão, data e desativação; teste de produção com conteúdo depende de autorização. Não há alteração de D1.


## v2.0.6 — Leitor de estudo: narração local e calendário

Narração opcional por voz portuguesa instalada no aparelho (Web Speech API, localService=true, preferência pt-BR, sem serviço externo de TTS). Texto dividido em blocos curtos, parágrafo realçado, cancelamento ao trocar de seção, fechar ou ocultar a página, e proteção contra callbacks antigos. Disponibilidade depende do navegador/TV; quando não há voz local compatível, o leitor informa e continua utilizável. Calendário mensal e histórico local, com navegação para datas de publicações importadas e marcação na data efetivamente lida. A consulta online continua restrita ao dia atual; nenhuma alteração no servidor ou na autorização. Controles de seções ocultos quando só existe uma. Sem novo D1, sem sincronização do histórico nesta versão, sem referências interativas ou áudio oficial ainda. Testes de sintaxe e lógica simulada; iPhone e webOS precisam de teste real.


### Diagnóstico de áudio de estudo

`/api/study-audio-probe` consulta exclusivamente metadados públicos de Mateus 19 e do artigo 2025241, em português brasileiro, para verificar marcadores de versículos e parágrafos. Não baixa áudio, não entrega texto, não altera a reprodução. Sem mudança de versão do cliente. Verificar resposta real após deploy.


Diagnóstico de áudio rev. 2: controle RTF conhecido, variantes HTML/JSON e consulta por livro bíblico, estágios de erro explícitos, redirecionamentos relatados sem segui-los, resposta UTF-8 e no-store. Não retorna conteúdo de publicação ou baixa áudio. Sem mudança do leitor.


Diagnóstico de áudio rev. 3: `?compact=1` retorna intervalos em segundos dos marcadores oficiais do artigo e de Mateus 19:6, validados contra a duração da faixa. IDs internos de parágrafo não são tratados como números impressos. Sem alteração do player, sem download de MP3 e sem armazenamento de conteúdo. Teste sintético aprovado; validar valores reais.


### Teste manual de intervalos oficiais

`/study-audio-test.html` contém somente os URLs oficiais e os intervalos reais do diagnóstico de 10/12/2026: Mt 19:6, e marcadores candidatos 20, 21, 88 do artigo 2025241. Selecionar, aguardar o seek, clicar em Reproduzir. Parada por timeupdate e intervalo de 50 ms (precisão real depende do aparelho). Não baixa nem hospeda arquivos, não modifica o player principal, não afirma a correspondência dos IDs internos com os parágrafos impressos. Teste sintático aprovado; reprodução e correspondência exigem audição real.


## v2.0.7 — Áudio oficial no leitor

Reprodução direta de intervalos da Bíblia a partir de marcadores verseNumber e referências reconhecidas no início do texto diário. Endpoint de metadados limitado à Bíblia (até 10 versículos) e ao mapeamento manual validado do artigo 2025241 (IDs 20 e 21; não inclui descrição 88). A leitura dos parágrafos originais é rotulada separadamente da narração do texto diário adaptado, que continua usando a voz local. Sem recorte, proxy ou armazenamento de áudio; nenhum novo acesso ao texto. Seleção, preparo e clique para reproduzir, com avanço entre intervalos e fallback a toque adicional quando autoplay bloqueado. Parada ao sair, mudar seção, esconder página ou iniciar mídia principal. O reconhecimento de referências é conservador; a correspondência automática de parágrafos ainda não está implementada. Metadados e reprodução de teste anteriores confirmados por usuário; testes da nova integração são simulados.


## v2.0.8 — Áudio bíblico e diagnóstico de disponibilidade

Reconhecimento de referências com caracteres invisíveis e citações iniciais unidas ao comentário; referências verificadas de 10 e 11/12/2026 para o texto diário identificado. Botão bíblico explícito, inclusive quando indisponível, e link do artigo de 11/12 enquanto os IDs de parágrafo aguardam validação. Diagnóstico ` /api/study-audio-probe?case=dec11&compact=1 ` para Isaías 55:7 e artigo 2025291. Sem mapeamento presumido dos parágrafos. Sem ampliação de acesso à publicação. Testes sintáticos e simulados; verificar iPhone após deploy.


## v2.0.9 — Anúncio híbrido do texto diário

Ao preparar o áudio bíblico, o leitor oferece Ouvir com anúncio (data da seção e referência por voz local em português, seguida do intervalo oficial do versículo) e Só versículo (sem TTS). O anúncio não lê o versículo nem o comentário e só ocorre uma vez por sequência. Sem voz compatível, segue diretamente à gravação oficial. Cancelamento ao fechar, trocar mídia ou ocultar a página; proteção de callbacks antigos e timeout. Se o navegador bloquear a reprodução automática após o TTS, oferece Reproduzir áudio sem repetir o anúncio. Nenhuma alteração ao mapeamento de A Sentinela ou ao servidor. Testes simulados; validar a transição real no iPhone e na TV.


## v2.1.0 — Mural de imagens no leitor

Texto prioritário e mural lateral na TV, fotos levemente inclinadas, galeria horizontal compacta no celular e visualização ampliada com setas/Voltar. Links selecionados manualmente nas páginas oficiais dos artigos 2025241 e 2025291, carregados diretamente da fonte somente quando o usuário escolhe Ver fotos. Sem scraper, proxy ou armazenamento de imagens. Ilustrações de outros parágrafos são rotuladas como tais; não há mapeamento automático para outras datas. Usar apenas quando permitido pelos termos/autorização aplicáveis; não se presume licença de redistribuição. Alguns links são miniaturas, e a disponibilidade/resolução real deve ser verificada. Sem mudanças no servidor, D1 ou áudio. Testes sintáticos e de mapeamento; validar em TV e iPhone.


## v2.1.1 — Galeria resiliente

No artigo 2025291, substituídos os dois links que falharam no iPhone por uma seleção de duas imagens em resolução XL, verificadas por abertura direta no CDN oficial: cnt_8 (foto já exibida, em enquadramento horizontal) e cnt_5 (§10, cancelamento de dívidas). Não repetir a mesma imagem com enquadramento diferente. As fotos só aparecem após carregamento real; erros removem os cartões e o visualizador navega apenas entre imagens carregadas. Se nenhuma carregar, exibe link ao artigo. Não houve verificação de todas as ilustrações; sem scraping, proxy ou cópias de imagens. Testes sintáticos e de navegação simulada; validar novamente no iPhone/TV.


## v2.2.0 — Texto diário e Reuniões na navegação principal

Quatro cartões equivalentes na home (Músicas, Programas espirituais, Texto diário, Reuniões), grade 2×2 compacta no celular, rotas independentes daily/meetings com histórico e estado de leitura existentes; #worship continua como alias do texto diário. Reuniões preserva seleção de semana, links oficiais e marcações (não adiciona leitor integrado de reunião). No celular, fonte inicial menor, título sem duplicação, controles avançados recolhidos em Mais e mural reduzido. Sem alterações de áudio, conteúdo ou servidor. Testes de sintaxe/IDs/rotas; validar em iPhone/TV.


## v2.3.0 — Preparação local de reuniões

Reuniões com cartões próprios para Vida e Ministério e Estudo de A Sentinela; EPUB oficial importado localmente, seleção explícita de publicação e seção para a semana, prévia, vínculo persistente, leitura e retomada de posição por reunião/semana/seção, narração local, marcação de conclusão. O parser de reunião preserva cada documento do spine com subtítulos internos em vez de separar cada subtítulo; a importação diária não muda. Os arquivos e os vínculos permanecem no aparelho. Não consulta nem redistribui conteúdo de reuniões pelo servidor; o usuário baixa a publicação oficial e escolhe a seção correta. Áudio oficial e imagens específicas de reuniões ainda não mapeados. Testes sintáticos e simulados; testar com EPUB oficial real.


## v2.3.1 — Identificação local do material da semana

Metadados e links oficiais conferidos manualmente para as semanas ISO 49–51 de 2026; nenhuma coleta automatizada de HTML ou publicação. O leitor procura a seção correta nos EPUBs locais pelo identificador documental, título exato associado à edição ou data semanal com ano comprovado. Ambiguidades mantêm seleção manual. Ao importar a edição correta, abre automaticamente quando a correspondência é única. Link à programação oficial e à edição para download; outros períodos não recebem títulos presumidos, mas a identificação local por data continua disponível. Não há download automático do conteúdo, proxy, nem redistribuição de texto; respeitar termos oficiais. Testes sintáticos e simulados, ainda sem EPUB real ou teste de TV.


## v2.3.2 — Catálogo de reuniões no Cloudflare

Endpoint GET /api/meeting-catalog restrito às edições mapeadas. Retorna apenas URLs oficiais de arquivos, não o conteúdo; diagnóstico HEAD opcional informa CORS e status sem baixar o corpo. Ao iniciar preparação, tenta obter EPUB diretamente no navegador, processa localmente e abre a seção quando há identificação única. Falhas oferecem o endereço oficial para download/importação. Não replica o processamento de texto do endpoint diário no servidor; não presume autorização editorial. Testes simulados, disponibilidade de EPUB/CORS ainda precisa ser verificada no ambiente real.


Diagnóstico meeting-catalog revisão 2: lista metadados de RTF por faixa/documento, mesmo quando o nome não coincide com o arquivo de edição integral. HEAD de até três candidatos para verificar CORS e disponibilidade. Não baixa corpo de publicações, não altera leitor nem presume que RTF exista para cada artigo. Validação sintática e de URLs simulada.


## v2.3.3 — RTF individual por reunião

Usa metadados do catálogo oficial com faixa e data; prioriza RTF individual, com correspondência dos nomes verificados nas semanas 49–53/2026 (exceto Sentinela 49, faixa ainda não confirmada). Corrige mojibake para comparação; valida extensão, host, edição e data. Parser RTF local mantém o artigo completo. Importação do arquivo exato da reunião abre o leitor automaticamente. O catálogo é consultado via Cloudflare, sem servir o corpo dos RTFs. CORS ausente no HEAD fornecido pelo usuário; download direto pode falhar, então disponibiliza link do arquivo individual. Não promete leitura online integral sem permissão de redistribuição. Testes simulados; parser real e implantação ainda requerem validação.


## v2.3.4 — Leitura online privada das reuniões

Reutiliza o parser RTF do texto diário em módulo compartilhado; POST /api/meeting-reading valida a chave familiar pelo D1, exige STUDY_CLOUD_AUTHORIZED=true, aceita apenas a semana atual no horário de Brasília e um dos dois tipos. URLs individuais confirmados para W50–W53/2026. Sem conteúdo persistido no servidor ou no IndexedDB para leitura online, sem proxy arbitrário, sem cache de respostas, sem rota GET de conteúdo. A autorização de implantação existente só deve estar habilitada quando houver permissão aplicável para esse processamento das publicações; não equivale a licença editorial. O leitor prioriza material local já vinculado, depois leitura privada online, sem repetir downloads bloqueados por CORS. Mantém importação local e links oficiais. Testes sintáticos, datas e parser sintético; implantação e RTF reais ainda não testados.


## v2.3.5 — Navegação de estudo de A Sentinela

Classificação conservadora de perguntas numeradas e parágrafos correspondentes em blocos distintos; requer a sequência numérica completa, sem alterar texto nem omitir material no modo completo. Quando reconhece grupos, mostra navegação por pergunta e opção de focar no trecho; TTS respeita o recorte selecionado. Se não reconhecer o formato real, preserva leitura integral sem inventar numeração. Não altera acesso a publicações ou processamento cloud. Testes sintáticos e exemplos sintéticos; formato real ainda requer validação visual.


## v2.3.6 — Gravação oficial de A Sentinela

Áudio integral do artigo selecionado (docid confirmado), consulta de metadados e reprodução direta da URL oficial, sem relay ou armazenamento de MP3. Reutiliza fluxo de preparação/gesto de reprodução para iOS; controles de pausa, retomada, posição e ±15 s. Leitura diária mantém clips existentes. GET /api/study-audio?kind=meeting&doc=2026601 inclui timing (IDs e intervalos oficiais) para diagnóstico; ainda não presume a associação entre IDs e números de parágrafos. Modo de trecho é desativado ao iniciar a faixa integral. Testes simulados; catálogo real, duração, reprodução e associação dos marcadores precisam de validação.


## v2.3.7 — Sincronização experimental da reunião

Artigo 2026601: mapa candidato dos 19 parágrafos e 16 perguntas inferido da ordem da matéria oficial e dos 52 intervalos recebidos do catálogo. Validação estrita de ID, sequência, duração e número de marcadores. Navegação e destaque do texto somente quando a estrutura local coincide com o intervalo numerado. Controle opcional de pausa no final do grupo, com retomada manual, e seleção de pergunta durante a reprodução. Não extrapola IDs para outros artigos; áudio integral permanece disponível sem mapa. Primeira pergunta sem número no corpo reconhecida apenas para esse documento; aceita referências entre parênteses após interrogação. Mapeamento deve ser confirmado por escuta no aparelho; descrição de imagens não é automaticamente associada ao corpo do parágrafo. Testes de sintaxe, DOM, mapa e rejeição de catálogo divergente.


## v2.3.8 — Texto diário simplificado para TV

Leitor diário datado: 24 px padrão TV (dois cliques A− a partir de 32 px), 22 px móvel e preferências já salvas preservadas. Galeria abre automaticamente quando há imagens mapeadas; controles de artigo, ocultar fotos, voltar ao texto e paginação redundante ocultos. Um botão inicia o versículo oficial quando a referência e o bloco isolado são reconhecidos, seguido de narração local do comentário; se não houver correspondência segura, narra o texto integral. Caso o aparelho bloqueie autoplay, o mesmo botão permite iniciar a gravação; caso não ofereça voz local PT, comentário fica para leitura na tela. Referências abreviadas apenas na apresentação, versículo destacado com referência separada quando reconhecido. Reuniões mantêm controles existentes. Testes sintáticos e de formatação; encadeamento real depende do navegador/voz local.


## v2.3.9 — Entrada direta no texto diário

A navegação abre o texto do dia sem tela intermediária. Busca somente material local já existente ou leitura privada online, com cancelamento por mudança de tela, limite de espera e estado explícito de erro/repetição. Não tenta baixar nem oferece importação nesse fluxo. Histórico acessível por botão discreto dentro do leitor; material anterior apenas se já disponível localmente. Sair/Concluir retorna ao início. Controles legados de biblioteca preservados ocultos para não apagar dados existentes; reuniões não alteradas. Validação sintática/DOM/versão; execução real na TV pendente.


## v2.3.10 — Fila de áudio oficial no texto diário

Quando ambos os recortes oficiais estão mapeados, prepara Bíblia e artigo antes de reproduzir e encadeia os intervalos na mesma instância de áudio. Se o navegador bloquear uma transição, o mesmo botão oferece continuar o comentário. Quando o recorte de A Sentinela ainda não está mapeado, narra localmente se houver voz PT; caso contrário informa explicitamente a indisponibilidade. 10/12/2026 tem mapeamento confirmado; 11/12/2026 (doc 2025291) ainda precisa dos marcadores reais. Sem atribuir intervalos por suposição. A gravação original pode incluir conteúdo omitido no texto diário. Testes sintáticos e fila simulada, reprodução real pendente.


## v2.3.11 — Banco de anúncios estáticos

Inclui MP3 local `audio/comment.mp3` como ligação antes de comentários oficiais mapeados. `scripts/generate-study-voice.py` gera um banco PT-BR de 268 anúncios genéricos com eSpeak e FFmpeg (dias, meses, livros, números 1–176 e conectores), em `audio/study-voice.mp3` e `audio/study-voice.json`. Quando os dois arquivos estiverem disponíveis, a fila monta data e referência bíblica a partir dos marcadores, sem TTS do navegador. Se estiverem ausentes, mantém o fluxo anterior com a frase de ligação. Não sintetiza publicações nem resolve os intervalos de comentários ainda não mapeados. O gerador pode ser executado com `python3 scripts/generate-study-voice.py` após instalar espeak-ng e ffmpeg. O banco completo ainda não foi gerado nesta revisão.


## v2.3.12 — Recuperação do áudio diário

Banco estático gerado em main (268 marcadores). Falhas nos anúncios de data/referência ou frase de ligação não cancelam o áudio oficial; a fila pula a etapa opcional. Falhas essenciais identificam etapa e código MediaError, com tentativa pelo mesmo botão. URL absoluta e revisão de cache para o banco. Sem alteração de conteúdo ou novos intervalos de artigos; comentário de 11/12 ainda não mapeado. Testes simulados de recuperação e sintaxe; implantação e reprodução LG não verificadas.


## v2.3.13 — Comentário oficial de 11/12

Ativa a fila de A Sentinela para o artigo 2025291, com marcadores 7, 8, 39 e 9 e verificação dos limites enviados no diagnóstico. A associação é inferida pela ordem do artigo; o marcador 39 é material complementar do §2 e ainda precisa de conferência auditiva. A leitura utiliza parágrafos originais completos, não uma reprodução literal do resumo diário. Exclui perguntas numeradas. A frase de ligação usa o MP3 independente. Remove fallback de TTS em tempo real no botão de leitura diária, mantendo avisos de indisponibilidade. Não automatiza ainda o mapeamento de outros dias. Teste de catálogo e fila simulados; reprodução LG e implantação real pendentes.


## v2.3.14 — Resolução de áudio diário por referência

Mantém os dois mapeamentos já testados. Para novas datas, interpreta a referência editorial no fim do texto, usa consulta privada autenticada (mesma autorização aplicável do leitor cloud) exclusivamente no dia corrente, identifica o link oficial exato, segue apenas redirecionamento oficial para artigo e associa números de parágrafos aos IDs explícitos da página e marcadores do catálogo MP3. Sem varredura em lote, armazenamento de HTML ou retransmissão de áudio; só retorna metadados. Falha fechada se faltar o número, houver IDs duplicados ou referência ambígua. Não inclui automaticamente notas/legendas de imagens; reproduz parágrafos originais completos. Formatos de referência bíblica por extenso e abreviações reconhecidos. Consultas automatizadas condicionadas à permissão editorial aplicável. Testes sintéticos; HTML oficial e execução Cloudflare ainda não validados.


## v2.3.15 — Consideração de A Sentinela por pergunta

Modo por pergunta com botão único de reprodução/pausa/retomada. Usa intervalo oficial correspondente à pergunta e seus parágrafos somente quando o mapa de áudio e a estrutura local correspondem. Para no final do grupo e não avança automaticamente. Barra de progresso relativa ao trecho. Índice e modo salvos localmente, com artigo completo sempre disponível. Ativa modo por pergunta por padrão apenas se todos os 16 grupos do artigo 2026601 forem reconhecidos. Outros artigos mantêm leitura integral e áudio integral quando disponíveis; o mapa de sincronização ainda não é genérico. Não altera texto diário nem conteúdo de fontes. Testes sintáticos e de seleção de intervalos; confirmar na TV com RTF real.


## v2.3.16 — Imagens da reunião por pergunta

Links oficiais diretos das três imagens do artigo 2026601 confirmados na publicação (parágrafos 1, 9–10 e 14). Não copia nem retransmite imagens. Filtra galeria por interseção do intervalo do grupo com o intervalo da imagem, abre automaticamente e oculta quando não há imagem; artigo integral mostra todas. Ampliação preservada. Evita recriar imagens ao atualizar o mesmo grupo. Se falharem todas as imagens na reunião, libera espaço do leitor. Outros artigos ainda dependem de metadados confirmados, sem supor URLs. Testes sintáticos, DOM e filtro; carregamento real na LG pendente.


## v2.3.17 — Reconhecimento de perguntas no RTF acessível

O formato exibido no aparelho usa `Pergunta 1.` em vez de apenas `1.`. Reconhece agora Pergunta/Perguntas, intervalos com hífen, vírgula ou e, e Parágrafo N. Divide pelos limites explícitos das perguntas, inclusive quando a numeração do corpo não aparece. Ativa modo por pergunta por padrão nessa estrutura. Para 2026601, expande intervalos usando o mapa conhecido somente se a sequência completa de inícios coincidir. Destaque individual de parágrafo depende de identificação segura; áudio do grupo exige correspondência do mapa já validado. Artigo completo continua acessível. Normaliza referências bíblicas na reunião também. Testes com fixtures sintéticas do formato observado, ainda não com RTF real completo.


## v2.3.18 — Reunião otimizada para TV sem rolagem manual

Modo por pergunta obrigatório quando a estrutura está reconhecida. Remove alternância Artigo completo. Fonte TV inicial 20 px (32 menos três passos de 4), respeita o tamanho preferido e ajusta automaticamente até 18 px para caber. Se ainda houver excesso, páginas discretas de continuação com sobreposição de uma linha para evitar perdas; texto original preservado. Celular mantém rolagem. Foto contextual ocupa melhor a coluna. Recalcula após mudança de pergunta, fonte, tamanho da janela, estado de áudio e carregamento da galeria. Sem auto-scroll por destaque na TV. Se não identificar nenhuma pergunta, mantém leitura integral como fallback para não perder acesso ao conteúdo. Testes sintáticos, DOM e simulação geométrica de paginação; dimensões/legibilidade na LG ainda não testadas.


## v2.3.19 — Referências bíblicas interativas

Referências explícitas consecutivas na reunião são selecionáveis; janela com áudio oficial e consulta privada ao texto, condicionada à autorização existente. Se a estrutura oficial não for reconhecida, oferece link oficial sem inventar texto. Retorna à pergunta sem reiniciar a leitura; interrompe áudio anterior. Listas não consecutivas e referências implícitas ainda não são interpretadas. Testes de sintaxe, DOM e parser; consulta real e navegação LG pendentes.


## v2.3.20 — Sincronização semanal experimental

Descoberta de A Sentinela da semana atual pelo calendário oficial e RTF por docid/edição; arquivos existentes preservados. Extrai metadados de perguntas, parágrafos e imagens relacionadas e valida correspondência dos marcadores com o RTF. Sem tempos estimados, sem armazenar publicações ou retransmitir mídia; autorização aplicável necessária. Artigo 2026601 preservado. Testes sintéticos; formato real HTML, catálogo e reprodução ainda não verificados. Vida e Ministério não alterada.


## v2.3.21 — Vida e Ministério por partes

Reconhece as três seções da apostila e partes numeradas com duração explícita, incluindo abertura e encerramento. Mantém todos os blocos do material em ordem, sem duplicar ou suprimir conteúdo. Usa o leitor por partes com seleção, duração, retomada local, ajuste automático de fonte e páginas na TV; referências bíblicas continuam interativas. Se o formato não puder ser reconhecido com segurança, mantém leitor convencional. Não adiciona áudio de partes, publicação de referência ou vídeos nesta revisão. Testes sintéticos baseados na estrutura oficial da semana de 7–13/12, não no RTF real completo.


## v2.3.22 — Preparação por objetivos

Vida e Ministério oferece Leitura e joias, Estudo bíblico de congregação, Nossa Vida Cristã e Ministério, com navegação por ambiente. Leitura abre capítulos do título semanal, áudio integral oficial e páginas de cinco versículos. Caderno local por semana e biblioteca, edição/exclusão, sem sincronização. Outros ambientes ainda exibem as partes da apostila. Pesquisa, vídeos e leitura vinculada do estudo de congregação pendentes. Testes sintéticos; validar na TV e com catálogo real.


## v2.3.23 — Leitura bíblica sem anotações na TV

Oculta o caderno e controles de anotação na interface ampla/TV e em navegadores identificados como smart TV. Números dos versículos permanecem visíveis, sem botões de joias. Em telas compactas não identificadas como TV, o caderno continua opcional e local; nenhum dado existente é apagado. Sem alteração no áudio ou na consulta bíblica. Testes estáticos; confirmar layout no aparelho.


## v2.3.24 — Leitura bíblica acompanhada

A leitura semanal destaca o versículo conforme os marcadores oficiais de áudio e avança automaticamente páginas de cinco versículos. Pré-carrega a próxima página apenas em memória; erro de texto não impede áudio e permite tentar novamente. Pausa/continua sem reiniciar; avançar ou voltar manualmente reposiciona a gravação. Ajuste de fonte na TV até 18px; rolagem residual se cinco versículos excepcionalmente longos não couberem. Nenhuma alteração na leitura diária ou na Sentinela. Validação sintática e teste unitário de marcadores; reprodução real ainda precisa ser testada no aparelho.


## v2.3.25 — Pesquisa por versículo na leitura semanal

Selecionar o número do versículo abre painel de pesquisa, pausa a gravação e mantém página e posição. Referências cruzadas, Guia de Pesquisa e Índice são metadados consultados na Bíblia oficial, por referência única, com autorização e autenticação existentes. Sem conteúdo gerado, sem cache persistente. Listas paginadas e links oficiais; referências cruzadas ainda são apresentadas como lista textual, publicações abrem na fonte oficial, não no leitor. A estrutura real de HTML não foi inspecionada diretamente; validação com exemplos sintéticos e fallback à fonte. Nenhuma alteração no texto diário ou Sentinela.


## v2.3.26 — Estudo bíblico de congregação (experimental)

Na área Estudo bíblico de congregação, abre a publicação indicada pelo link da apostila da semana atual, por consulta privada com autorização existente. Divide a leitura em blocos e as etapas pelas divisões oficiais do capítulo; imagens associadas pela posição no conteúdo e referências oficiais, sem guardar textos ou copiar mídia. Áudio integral do capítulo se o catálogo confirmar docid; não há sincronização por parágrafo nesta versão. Fontes vinculadas abrem no site oficial. Ao sair do capítulo, retorna à apostila. Estrutura HTML e disponibilidade real de áudio precisam de teste na TV; se não reconhecidas, apresenta erro em vez de inventar conteúdo. Testes de sintaxe, DOM e fixtures.


## v2.3.27 — Correção do texto bíblico

Corrige seleção de versículos no HTML WOL: IDs de spans `v{livro}-{capítulo}-{versículo}-{instância}`, múltiplos fragmentos em ordem e correspondência exata; aceita também o formato anterior quando identificado sem ambiguidade. Consulta a edição de estudo e, se necessário, a edição padrão. Rejeita faltas/duplicidades e mostra diagnóstico por edição sem expor chave ou conteúdo adicional. Retry de texto não interrompe áudio; capítulos e janela de referência usam o mesmo endpoint. Mantém autorização existente, sem cache persistente. Testes de seletor e extração simulada, não teste HTTP real autenticado.


## v2.3.28 — Diagnóstico de fontes bíblicas

O HTTP 403 da WOL foi confirmado na TV. Não tenta contornar a restrição nem introduz importação manual. Botão no erro consulta os formatos oficiais RTF/TXT/EPUB de nwt/nwtsty e conta campos, hiperlinks e outros elementos estruturais no RTF já autorizado da semana de 7–13/12. Retorna apenas metadados, com autenticação da biblioteca; nenhum texto de publicação é retornado. Diagnóstico ainda precisa ser executado em produção.


## v2.3.29 — Links oficiais no RTF da reunião

Preserva metadados de hiperlinks HTTPS da fonte jw.org, associando o resultado de cada campo à linha do RTF quando a associação for inequívoca. O texto da publicação não muda; referências bíblicas reconhecidas continuam abrindo o leitor interno, outros links reconhecidos abrem a fonte oficial. O diagnóstico v5 informa quantos links foram preservados, sem retornar o texto. Não altera o fluxo bíblico por RTF já implementado nem introduz importação manual. Testes sintéticos; correspondência com os 17 campos do arquivo real e leitura de Ezequiel pendentes de confirmação no aparelho.


## v2.3.30 — Biblioteca essencial local

Fila automática por aparelho, catálogo a cada 12 h, pausa quando a página fica oculta ou sem conexão. IndexedDB guarda arquivos bíblicos RTF ZIP e publicações EPUB processadas; mantém leitura online como fallback. Inclui `th`, `wcg` (livro vigente confirmado; atualizar código quando mudar), apostila, Sentinela e texto diário. A transferência integral e a coleta de contagens de áudio requerem autorização específica do titular para esse uso: `STUDY_CLOUD_AUTHORIZED=true` e `STUDY_OFFLINE_RELAY_AUTHORIZED=true`. Não habilitar apenas por conveniência. Sem autorização o catálogo continua disponível, mas a fila não transfere arquivos. Nenhuma publicação fica armazenada no servidor. Bíblia: leitura local valida os capítulos contra a numeração oficial, prepara contagens em sequência e rejeita arquivos incompatíveis. Imagens e áudio continuam online. A integração de EPUB das reuniões usa o leitor existente; associação automática de capítulos de wcg e lições de th ainda precisa ser concluída. Validação em TV e catálogos reais pendentes.


## v2.3.31 — Áudio diário por catálogo e EPUB oficial

O resolvedor de comentários deixa de depender de requisições HTML à WOL, que retornaram HTTP 403. Consulta a edição oficial em EPUB no CDN, analisa identificadores de artigos/parágrafos e valida os intervalos MP3 pelo docid. Para 12/12/2026, artigo 2024360 confirmado editorialmente (parágrafos 13–14); para outras datas, exige correspondência única dos trechos do comentário com os parágrafos do artigo. A leitura do arquivo ocorre em memória na consulta privada autorizada; não transfere EPUB ao usuário, não persiste publicação, nem estima tempos. Mantém as duas gravações previamente mapeadas. Diagnóstico compacto do áudio de 12/12 disponível em study-audio-probe?case=dec12. Estrutura real do EPUB e catálogo ainda não validados em produção; testes sintéticos.

## v2.4.0 — Texto diário na TV

O leitor acompanha o calendário de Brasília e prefere a cópia válida mais recente do aparelho. Na falta dela, usa a leitura privada do dia, quando habilitada. Se a rede cair, a leitura de uma publicação já instalada continua disponível. A reprodução de áudio oficial depende de conexão. A mudança de data aguarda o fim da reprodução e respeita a consulta manual a outros dias.

O botão **Ouvir texto e comentário** prepara em paralelo o versículo e o comentário. O anúncio gravado é opcional. O comentário usa os parágrafos da gravação de A Sentinela, que podem incluir frases omitidas no resumo diário. Não requer voz TTS no aparelho. O aplicativo verifica a referência, a identificação do artigo e os marcadores oficiais, inclusive para citações que abrangem duas páginas. Em falha, **Tentar só o comentário** dispensa repetir o versículo. Os artigos de 25 a 27 de dezembro de 2026 têm identificadores conferidos na referência editorial do dia em https://wol.jw.org/pt/wol/h/r5/lp-t/2026/12/26. As demais datas sem associação explícita exigem correspondência única no EPUB. Mantêm-se as autorizações de leitura e a limitação da API ao dia corrente.

Em **Ajustes → Publicações neste aparelho**, gerencie as importações. Publicações automáticas aparecem identificadas e ficam fora do limite de 24 importações pessoais. A leitura de Vida e Ministério procura o intervalo exato da semana atual no catálogo da apostila quando não há associação fixa. Em caso de dúvida, oferece a fonte oficial. Correções adicionais incluem títulos de livros numerados, áudio do artigo 2026604, resposta do controle pelo celular e Voltar no pareamento.

Execute `node --test tests/family-media.test.mjs` com Node 22.12+ para validar os fluxos com dados simulados, sem acessar a rede. Na LG, confira início e passagem para o comentário, perda de conexão e retomada pelo botão de nova tentativa. Os testes locais não validam o catálogo ao vivo nem os codecs do aparelho.

## v2.5.0 — Estudo em família e retomada entre aparelhos

**Ajustes → Sincronizar aparelhos → Sincronizar estudos** ativa o compartilhamento separadamente em cada aparelho conectado à mesma biblioteca. Na primeira ativação, os dias considerados e as reuniões marcadas localmente entram na mesclagem. Depois, ao mudar de parte ou pergunta, a posição é salva por semana e tipo de reunião. A retomada ocorre ao reabrir o material. Uma leitura em andamento não muda de página por causa de outro aparelho. A tela inicial mostra a conclusão do dia e a quantidade de reuniões preparadas.

A sincronização guarda até 500 registros com chave de calendário, marcação ou posição numérica e hora da alteração. O mesmo item é conciliado pela alteração mais recente. Os aparelhos precisam estar com o relógio correto. Anotações, publicações e transcrições ficam fora desse conjunto. Desativar em um aparelho preserva o que já foi compartilhado. Não há mudança de esquema do D1. A atualização de favoritos por um cliente antigo preserva os estudos.

O texto diário abre as referências bíblicas no próprio leitor. O comentário continua usando a gravação oficial e pode mostrar a imagem fornecida pelo catálogo para aquele artigo. No estudo de A Sentinela, alterne entre pergunta e texto completo. Se não for possível sincronizar as perguntas, a gravação integral ainda pode funcionar quando confirmada. Na ausência do calendário online, procura-se um único intervalo exato no catálogo RTF das quatro edições anteriores ao mês de início da semana.

A apostila reconhece referências a capítulos de wcg depois da introdução da seção, como na semana de [21 a 27 de dezembro de 2026](https://wol.jw.org/pt/wol/d/r5/lp-t/202026408). A lição de th exige uma cópia local. Para o estudo de congregação, uma cópia local com capítulo identificado pode substituir uma consulta online indisponível. A autorização de transferência automática permanece inalterada. A disponibilidade depende da edição, do formato e do acesso à fonte.

Validação com Node 22.13+ ou 24 e `node --test tests/family-media.test.mjs`. Inclui duas sessões simuladas e banco SQLite em memória, sem credenciais de produção. Na TV e no celular, ative o compartilhamento nos dois, mude de pergunta, sincronize e reabra a mesma reunião. Verifique também a consulta bíblica, a volta ao leitor e a leitura offline dos capítulos já instalados.

## v2.6.0 — Controle da leitura na TV

Abra o material na TV. No celular, use uma das duas conexões.

- **Temporária** — Na TV, escolha Controle pelo celular → Gerar código. Escaneie o QR Code e toque em Conectar. O painel de leitura aparece na aba Player enquanto o leitor estiver aberto.
- **Minha casa** — Com os dois aparelhos na mesma biblioteca, marque na TV “Permitir controle pela família” e “Incluir leitura, posição e referências bíblicas”. Salve. No celular, escolha a TV em Minha casa ou toque na barra de reprodução quando ela aparecer. A autorização para controlar a leitura começa desligada e é independente da sincronização de estudos.

Use Anterior e Próximo para navegar por perguntas, trechos ou partes da área selecionada. As perguntas com vários parágrafos avançam em grupo. Use os botões de página para trechos que ocupam mais de uma tela. Toque numa referência para abrir o texto na TV e em Voltar à leitura para fechar a consulta. O controle oferece até 24 referências distintas do trecho atual. Apenas os links bíblicos reconhecidos pelo leitor são selecionáveis.

O áudio usa o player oficial da leitura. Se a TV bloquear o início, pressione Reproduzir nela. Quando não houver marcações por pergunta, escolha Texto completo e depois Ouvir. O acesso ao conteúdo continua dependendo das fontes disponíveis na TV. O controle não instala publicações.

Os comandos são individuais e vinculados à tela atual. A TV descarta comandos desatualizados. O controle recebe o tipo de leitura, números de posição, referências e estado dos botões, sem anotações, corpo de parágrafos ou endereços de mídia. A autorização de Minha casa pode ser revogada desmarcando a opção e salvando. Para desconectar um celular pareado por código, encerre a sessão temporária.

Para validar no aparelho, abra o texto diário sem música tocando, pause e retome o áudio. Abra A Sentinela, avance uma pergunta, consulte um versículo e volte. Feche o leitor e confira o retorno aos controles de mídia.

## v2.6.1 — Comentário diário sem dependência de EPUB

O catálogo de julho de 2024 devolveu HTTP 404 para o EPUB, embora o MP3 estivesse disponível. Para as citações conferidas de 25/12/2026 a 01/01/2027, o servidor consulta diretamente o catálogo MP3 e exige marcadores únicos do artigo indicado. Em 26/12, a referência w24.07 25 §§ 18–19 corresponde ao artigo 2024486, IDs 27 e 28. A pergunta entre eles tem outro marcador e fica fora da leitura.

Para citações sem associação prévia, se a edição não estiver disponível em EPUB, o leitor consulta o índice da edição de estudo em português no jw.org. Verifica a página, a numeração, a correspondência textual e os marcadores. Continua recusando associações ambíguas. O serviço permanece restrito à biblioteca autorizada e ao dia atual em Brasília. Não armazena o artigo ou o áudio.

## v2.6.2 — Leitura direta do texto diário

**Ouvir texto e comentário** começa na gravação bíblica e passa direto aos parágrafos de A Sentinela. A data e a referência continuam na tela. A leitura dispensa o banco de voz e a frase de ligação. **Tentar só o comentário** começa no primeiro trecho da revista.

## 2.7.1 — Preparar a reunião na TV

A tela inicial da preparação mostra os recursos para usar com a Bíblia, a apostila ou o JW Library em mãos. As setas escolhem a atividade. OK leva às ações da atividade. Na imagem ampliada, esquerda e direita percorrem a galeria. Voltar fecha a imagem, o capítulo ou o vídeo. As perguntas de conversa são sugestões do app. O leitor completo continua disponível com as mesmas permissões.

O calendário em `meeting-weeks.js` inclui 18 semanas, de 26 de outubro de 2026 a 28 de fevereiro de 2027. Contém referências públicas, sem os arquivos de mídia. Fora dessa seleção, a consulta depende da disponibilidade do calendário oficial para o servidor. Se falhar, o app oferece o link oficial e mantém o leitor disponível. A gravação bíblica completa aceita lacunas entre os marcadores de versículos. Trechos isolados continuam exigindo marcação exata.

Para preparar uma semana adicional antes de publicar, execute `node scripts/meeting-weeks.mjs 2027-W09` substituindo a semana ISO. Confira as referências e os vínculos das imagens, rode `node --test tests/family-media.test.mjs` e atualize a versão do calendário no HTML e no cache do app ao lançar a atualização.
