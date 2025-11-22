# Invoice System - Client-Side Next.js Application

A fully client-side blockchain payment system built with Next.js that runs entirely in the browser. Accept cryptocurrency payments on 10+ EVM networks including Ethereum, Polygon, BSC, Arbitrum, and more.

## 🚀 Features

- **Fully Client-Side** - No backend servers required
- **Multi-Network Support** - 10+ EVM networks (Ethereum, Polygon, BSC, Arbitrum, Optimism, Avalanche)
- **Native & ERC20** - Support for both native currencies and ERC20 tokens
- **Mobile-First** - Responsive design optimized for mobile devices
- **PWA Support** - Install as a mobile app
- **Real-Time Monitoring** - Automatic payment status updates
- **MetaMask Integration** - One-click payments with wallet
- **QR Codes** - Easy mobile payments
- **Encrypted Storage** - Credentials stored encrypted in localStorage

## 📦 Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## 🔧 First-Time Setup

1. **Open the app** - Navigate to `http://localhost:3000`
2. **Initial Setup Modal** will appear
3. **Enter your details:**
   - **Merchant Address** - Where you receive 99.5% of payments
   - **POS Private Key** - For deploying contracts (⚠️ use a dedicated wallet with only gas fees!)
   - **Developer Address** - (Optional) Receives 0.5% platform fee

⚠️ **SECURITY WARNING**: Never use your main wallet's private key! Create a dedicated POS wallet with minimal funds.

## 🎯 How to Use

### For Merchants:

1. **Create Payment Intent**
   - Enter amount
   - Select network (Polygon, Ethereum, etc.)
   - Choose currency (native or ERC20 token)
   - Click "Create Payment Intent"

2. **Share Payment Link**
   - Copy the payment URL
   - Or show QR code
   - Send to customer

3. **Monitor Payments**
   - See real-time status updates
   - Payment auto-confirms on blockchain

### For Customers:

1. **Open Payment Link**
   - See amount and address
   - QR code displayed

2. **Pay via:**
   - **Option A**: Click "Pay with MetaMask" button
   - **Option B**: Send from any wallet/exchange to shown address
   - **Option C**: Scan QR code with mobile wallet

3. **Confirmation**
   - Page auto-detects payment
   - Shows "Payment Received" when confirmed

## 🌐 Supported Networks

### Mainnets:
- Ethereum (ETH) - USDC, USDT, DAI
- Polygon (MATIC) - USDC, USDT, DAI
- BSC (BNB) - USDC, USDT
- Arbitrum (ETH) - USDC, USDT
- Optimism (ETH) - USDC, USDT
- Avalanche (AVAX) - USDC, USDT
- AVES (AVS) - TEST, USDT, DAI

### Testnets:
- Sepolia (ETH)
- Polygon Amoy (MATIC)
- BSC Testnet (BNB)

## 🏗️ Architecture

```
Client-Side Application (Browser)
├── React/Next.js UI
├── ethers.js (Blockchain interactions)
├── localStorage (Encrypted credentials & intents)
└── Smart Contracts (Auto-deployed per payment)
```

### Payment Flow:

**Native Currency (ETH, MATIC, BNB):**
1. Deploy Invoice.sol contract
2. Customer sends currency to contract
3. Contract auto-forwards to merchant (99.5%) & developer (0.5%)
4. Payment confirmed instantly

**ERC20 Tokens (USDC, USDT, DAI):**
1. Deploy InvoiceERC20.sol contract
2. Customer sends tokens to contract
3. Browser polls blockchain every 5 seconds
4. When balance ≥ amount, shows as paid
5. Auto-distribution happens on payment

## 📱 Mobile/PWA

Install as mobile app:
1. Open in mobile browser (Chrome/Safari)
2. Tap "Add to Home Screen"
3. Use like native app

## 🔐 Security

### Client-Side Encryption
- Private keys encrypted with XOR + Base64 in localStorage
- For production: Use Web Crypto API for stronger encryption

### Best Practices:
1. ✅ Use dedicated POS wallet with minimal funds
2. ✅ Keep main funds in separate wallet
3. ✅ Only store enough for gas fees in POS wallet
4. ❌ Never share your private key
5. ❌ Never use production keys in testing

### Smart Contract Security:
- Reentrancy protection
- Access control modifiers
- Event logging
- Open source and verifiable

## 🛠️ Development

### Project Structure:
```
/app                    # Next.js pages
  /merchant            # Merchant dashboard
  /payment/[id]        # Customer payment page
/components            # React components
  SetupModal.tsx       # Initial setup
/lib
  /web3                # Blockchain interactions
    abi.ts             # Contract ABIs
    contracts.ts       # Deployment & monitoring
  /storage             # localStorage management
    credentials.ts     # Merchant config
    intents.ts         # Payment intents
  networks.ts          # Network configurations
/types                 # TypeScript types
/public                # Static assets
```

### Key Files:
- `lib/web3/contracts.ts` - Contract deployment & interaction
- `lib/networks.ts` - Network & token configurations
- `app/merchant/page.tsx` - Merchant dashboard
- `app/payment/[intentId]/page.tsx` - Customer payment page

## 🚢 Deployment

### Vercel (Recommended):
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

### Other Options:
- **Netlify** - Drag & drop `/out` folder
- **GitHub Pages** - Static export
- **IPFS** - Decentralized hosting
- **Any CDN** - Upload build files

### Build Commands:
```bash
npm run build    # Creates optimized production build
npm run start    # Runs production server
```

## 🔄 How Payments Work

### Native Currency:
1. Customer sends ETH/MATIC/BNB to contract address
2. Smart contract `receive()` function triggers automatically
3. Contract splits payment: 99.5% merchant, 0.5% developer
4. Forwards immediately (no backend needed!)
5. Page detects payment via blockchain polling

### ERC20 Tokens:
1. Customer sends USDC/USDT/DAI to contract address
2. Browser polls contract balance every 5 seconds
3. When balance ≥ invoice amount:
   - Status shows "PAID"
   - Merchant can manually distribute (or set up auto-distribution)
4. Distribution sends 99.5% to merchant, 0.5% to developer

## ⚙️ Configuration

### Adding New Networks:
Edit `lib/networks.ts`:
```typescript
export const NETWORKS: Record<string, NetworkConfig> = {
  'your-network': {
    id: 'your-network',
    name: 'Your Network',
    chainId: 12345,
    rpcUrl: 'https://rpc.yournetwork.com',
    explorerUrl: 'https://explorer.yournetwork.com',
    currencySymbol: 'YTK',
    isTestnet: false,
  },
};
```

### Adding New Tokens:
Edit `lib/networks.ts`:
```typescript
export const NETWORK_TOKENS: Record<string, TokenInfo[]> = {
  'your-network': [
    {
      address: '0x...',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
    },
  ],
};
```

## 🐛 Troubleshooting

### "Transaction Failed"
- Ensure POS wallet has sufficient gas fees
- Check network congestion
- Try increasing gas limit

### "Payment Not Detected"
- Wait 5-10 seconds for blockchain confirmation
- Check transaction on block explorer
- Verify correct network was used

### "MetaMask Not Working"
- Ensure MetaMask is installed
- Check you're on the correct network
- Try refreshing the page

### "Contract Deployment Failed"
- POS wallet needs native currency for gas
- Network RPC might be down - try different RPC
- Check network configuration

## 📄 License

MIT License - See LICENSE file for details

## 🆘 Support

- **Issues**: Create an issue on GitHub
- **Docs**: See `/docs` folder for detailed guides
- **Contract Source**: Check `/contract` folder for Solidity code

## 🎓 Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [ethers.js Documentation](https://docs.ethers.org)
- [EVM Networks](https://chainlist.org)
- [Smart Contract Security](https://consensys.github.io/smart-contract-best-practices/)

---

**Built with ❤️ using Next.js, ethers.js, and Tailwind CSS**

**Version**: 3.0.0 (Client-Side Edition)
