# Grabby Go

[English](README.md) · **Português (Brasil)**

Passe um arquivo da tela de um aparelho para a câmera de outro usando QR codes animados. O Grabby Go transporta **os bytes do arquivo**, não um link, e não precisa entender o formato. Funciona com PDF, imagem, ZIP, texto ou outro tipo dentro do limite de **2 MiB**. Comece pelo **QR de teste de câmera** e depois use um arquivo pequeno: arquivos maiores podem demorar bastante, porque é preciso ler todos os quadros que faltarem.

**[Abrir Grabby Go](https://overtiredguiga.github.io/grab-go/)** · [Releases e HTML independente](https://github.com/OvertiredGuiga/grab-go/releases)

## Enviar e receber

1. Abra o app uma vez com internet em cada aparelho e espere **Pronto para uso offline neste navegador**. Depois, reabra sem rede no mesmo navegador ou atalho. Se instalar um atalho, abra esse atalho ainda com internet uma vez e espere o mesmo aviso.
2. No emissor, escolha o arquivo e inicie a sequência de QR. No receptor, abra o Grabby Go, permita o uso de uma câmera compatível e aponte para a outra tela. O próprio Grabby Go lê os códigos; não precisa de outro leitor.
3. Veja o progresso no receptor. Repita os quadros faltantes quando necessário. Depois que o arquivo for verificado, clique em **Salvar arquivo**. O conteúdo é salvo sem alteração. O nome pode ser ajustado se tiver caracteres inseguros, e o Grabby Go não abre o arquivo recebido.

### Se a câmera abre, mas não lê

No emissor, toque em **Mostrar QR de teste**. No receptor, toque em **Iniciar câmera** dentro do Grabby Go, centralize o QR inteiro com a borda branca e ajuste um pouco a distância até ficar nítido. O teste deve oferecer um TXT pequeno para salvar. Para arquivos, o modo padrão **Estável** mostra QR menos densos e por mais tempo. **Manual** só avança quando você toca em **Próximo QR**; **Rápido** prioriza velocidade.

### Google Lens ou outro leitor externo

Use **Manual** para arquivos pequenos. Se o leitor oferecer **Copiar texto** do próprio QR, copie o texto inteiro que começa com `GGF1|`. Não selecione **Pesquisar** nem copie um resultado de OCR. No Grabby Go, abra **Colar do Google Lens ou de outro leitor de QR**, cole e toque em **Adicionar QR copiado**. Repita a cada QR. O Grabby Go valida e remonta o texto localmente; a leitura e o uso offline do Lens dependem do aparelho. Use o leitor interno para conteúdo privado ou sequências animadas.

Se não houver câmera, o receptor aceita imagens de quadros QR que já estejam no aparelho. Você ainda precisa de outro meio para levar essas imagens até ele. A **Demonstração cívica** continua em modo separado. O JSON dessa demonstração serve às fichas fictícias; não é necessário pra transferir arquivos comuns.

## Uso offline e privacidade

O botão opcional **Manter disponível offline** pede proteção contra limpeza automática do armazenamento local. O app não pede isso sozinho, e a pessoa ainda pode limpar os dados do site. As transferências de arquivos ficam em memória, separadas das fichas cívicas. Os quadros da câmera e os bytes do arquivo não são enviados à internet. Outra câmera que enxergar a tela pode ler os códigos. A conferência detecta alterações nos bytes, mas não autentica quem enviou.

Os testes automatizados reconstruíram PDF, imagem, ZIP, JSON, texto e arquivos binários byte a byte e leram imagens de QR. Velocidade e compatibilidade com câmera física ainda precisam ser testadas. As bibliotecas mantêm seus [avisos e licenças](vendor/THIRD_PARTY_NOTICES.md); o código próprio do projeto ainda não declara licença de reutilização.

## Desenvolvimento

O [código da transferência de arquivos](src/file-transfer/) acrescenta este modo ao app de navegador e ao HTML independente. Para reproduzir, use a pasta Pages do commit `49d44ac1e6a988c6c1b8b6e7c76b32b01c64de92` e o `Grabby-Go.html` da [v0.1.1](https://github.com/OvertiredGuiga/grab-go/releases/tag/v0.1.1). Veja `src/file-transfer/build_file_transfer.py --help`. Em um checkout com Node.js: `GRABBY_VENDOR_DIR=../../vendor node --test src/file-transfer/test-codec.cjs`.
