# Grabby Go · câmera nativa: compatibilidade e aceitação

## Limites verificados no código

- **Android:** o plugin mobile_scanner 7.1.3 tem minSdk 23 e compileSdk 36. O projeto usa o mínimo do Flutter instalado, **API 24 (Android 7.0)**. O APK também precisa oferecer a ABI do aparelho; confirmar nas saídas do build. O leitor usa CameraX e ML Kit **embutido** por padrão. Não habilitar a opção useUnbundled.
- **iOS:** o podspec do plugin declara iOS 12, mas a versão 7.1.3 só preenche rawBytes em **iOS 17+**. Isso não garante paridade binária: só homologar após receber um arquivo sintético com bytes fora de ASCII e conferir SHA-256. O crash de formato de pixel do iPhone 17 foi corrigido no plugin 7.1.4; não homologar iPhone 17 com 7.1.3. Atualizar o pin antes da fase iOS e testar cada versão realmente entregue.
- **Óptica:** 1280×720 é uma preferência negociada no Android. O aplicativo mostra a resolução reportada pelo scanner. Megapixels do sensor não definem compatibilidade. A nitidez e a largura do QR no quadro capturado importam mais. O ML Kit recomenda cerca de 2 pixels por módulo em códigos 2D. O QR padrão deste teste tem 65 módulos; são cerca de 130 px no quadrado preto/branco, ou 146 px incluindo a margem de 4 módulos. Alvo de teste: 195–260 px no símbolo em si, sem cortar a margem. Isso não é uma promessa de leitura em todo aparelho.
- **Lentes:** começa na traseira, com tentativa de frontal se a traseira não abrir e não houver recusa de permissão. Troca frontal/traseira é explícita. O foco central é um pedido, não garantia de foco. Com foco fixo ou macro inadequado, afaste a câmera, aumente o QR na tela e teste o perfil curto. Escolha independente de normal/ultrawide/telefoto é posterior ao pin 7.1.3 e não integra este POC; webcam/USB não consta como suportada.
- **Local:** se a permissão for recusada, permita em Configurações ou carregue uma imagem local de QR pelo seletor. Não salvar frames da câmera ou registrar dados QR nos logs. QR textual comum, imagem sem QR e leitura sem rawBytes não viram arquivo. Reinício, troca de tela e pausas não devem deixar câmera em execução.

## Autoteste e sequência

Use as imagens locais em physical-qa/camera-self-test. O manifesto contém bytes sintéticos verificáveis, incluindo 0x00, 0x80, 0x9f e 0xff. Essas imagens são para selfTestPacket, não para remontar arquivo.

1. Prepare o APK e os QR nos aparelhos autorizados. Ative modo avião **antes da primeira abertura** do app instalado. Abra o scanner e selecione a câmera padrão.
2. Mostre o QR curto pausado. Exigir leitura byte a byte e status “Teste da câmera aprovado”. Repita com o padrão e registre o tempo até primeira leitura, lente e resolução. Se só o curto passar, anote **perfil curto**, não compatibilidade geral.
3. Com arquivo sintético pequeno e o remetente nativo, leia sequência até concluir. Compare o SHA-256 do arquivo recebido com o original, com o tamanho e o nome esperados. Faça uma pausa/repetição real de quadros e um reset. Não confundir passagem do autoteste com a transferência.
4. Autorize e recuse acesso em testes separados. Em Configurações, revogue o acesso. Garanta que foto local funciona e que importá-la não derruba a câmera ainda ativa.
5. Coloque o app em segundo plano, retome, troque de aba e feche o leitor durante abertura e durante leitura. A prévia deve parar quando não visível; sem segunda câmera simultânea, travamento ou requisição de rede.

| Perfil | Primeiro teste | Verificação antes de marcar compatível |
| --- | --- | --- |
| Android próximo do mínimo/API 24+, traseira, aparelho de entrada | Curto, quadro cheio, luz regular | Primeira abertura avião, padrão e transferência SHA igual; ou “só perfil curto” |
| Android atual, traseira principal com autofoco | Padrão e sequência pequena | Autofoco/controle de foco, pausa e retomar; sem tráfego |
| Android/tablet com frontal de foco fixo ou só uma câmera | Curto com tela emissora maior e afastamento | Troca quando existem duas câmeras, fallback frontal quando necessário |
| iPhone/iPad iOS 17+ | Só após novo pin e build iOS permitido | Paridade do binário não ASCII, traseira/frontal e permissão. Teste físico pendente |
| Sem câmera permitida ou utilizável | Selecionar imagem local | Reconhece bytes da imagem, não pede acesso à câmera |
| USB/webcam/ultrawide/telefoto específicos | Fora do POC | Somente anunciar após controlar a lente pela API e testar em hardware |

Nenhuma linha de hardware está homologada pela simples passagem dos testes Dart ou pela geração de imagens.

## Fontes oficiais

- [mobile_scanner 7.1.3 e configuração de ML Kit](https://pub.dev/packages/mobile_scanner/versions/7.1.3)
- [Build Android v7.1.3](https://github.com/juliansteenbakker/mobile_scanner/blob/v7.1.3/android/build.gradle)
- [Disponibilidade dos bytes no Swift v7.1.3](https://github.com/juliansteenbakker/mobile_scanner/blob/v7.1.3/darwin/mobile_scanner/Sources/mobile_scanner/MobileScannerPlugin.swift#L1091-L1095)
- [Changelog do plugin](https://pub.dev/packages/mobile_scanner/changelog)
- [Google ML Kit, resolução e módulos](https://developers.google.com/ml-kit/vision/barcode-scanning/android)
- [DENSO, área de margem do QR](https://www.qrcode.com/en/howto/code.html)
