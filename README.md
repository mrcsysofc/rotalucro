# RotaLucro

Simulador rápido de corridas e calculadora de ganhos para motoristas de aplicativo (iniciando com **Uber**), feito com **React Native + Expo + TypeScript** e armazenamento **100% offline**.

## Funcionalidades do MVP

- **Simulador rápido ("Vale a pena?")**: informe valor da corrida (R$), distância (km) e tempo (min), com opção de somar deslocamento até o embarque.
- **Semáforo instantâneo**: avalia automaticamente como **ACEITAR**, **AVALIAR** ou **RECUSAR** comparando com suas metas de R$/km e R$/hora (padrão por **lucro líquido**, com alternância rápida para **bruto**).
- **Meu Carro & Metas**: cálculo automático de custo/km por combustível (Gasolina, Etanol, GNV ou Elétrico) + reserva de manutenção, ou modo manual.
- **Histórico offline**: salva simulações no aparelho (`AsyncStorage`) com resumo de médias e contagem por veredito.

## Como testar no celular (Expo Go)

1. Instale o aplicativo **Expo Go** no celular:
   - Android: Google Play Store
   - iPhone: App Store
2. No seu computador (com **Node.js 20+** instalado), clone o repositório e instale as dependências:

```bash
git clone https://github.com/mrcsysofc/rotalucro.git
cd rotalucro
npm install
npx expo start
```

3. Escaneie o **QR Code** que aparecer no terminal:
   - **Android:** abra o app **Expo Go** e toque em *Scan QR code*.
   - **iPhone:** aponte a câmera do iPhone para o QR Code.

> **Dica:** computador e celular precisam estar na mesma rede Wi-Fi. Se não estiverem (ou se a rede bloquear), rode `npx expo start --tunnel`.

## Como instalar de forma definitiva no celular (sem precisar do PC)

Para gerar um instalador `.apk` (Android) usando o serviço gratuito da Expo (**EAS Build**):

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

Ao finalizar, a Expo gera um link/QR Code para baixar e instalar o `.apk` diretamente no seu Android.

## Scripts úteis

- `npm start` — inicia o servidor Expo
- `npm test` — executa os testes unitários da calculadora (`vitest`)
- `npm run typecheck` — verifica tipagem TypeScript
