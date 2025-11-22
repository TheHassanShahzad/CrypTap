// Smart contract deployment and interaction using ethers.js

import { ethers } from 'ethers';
import { INVOICE_ABI, INVOICE_ERC20_ABI, INVOICE_BYTECODE, INVOICE_ERC20_BYTECODE, ERC20_ABI } from './abi';
import { getNetwork, getTokenInfo, isNativeToken, DEFAULT_DEVELOPER_ADDRESS } from '../networks';
import { ContractDeploymentResult, InvoiceStatus, CreateIntentParams } from '@/types';

// Get provider for a specific network
export function getProvider(networkId: string): ethers.JsonRpcProvider {
  const network = getNetwork(networkId);
  if (!network) {
    throw new Error(`Network ${networkId} not found`);
  }
  return new ethers.JsonRpcProvider(network.rpcUrl);
}

// Get signer from private key
export function getSigner(privateKey: string, networkId: string): ethers.Wallet {
  const provider = getProvider(networkId);

  // Ensure private key has 0x prefix
  const formattedKey = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;

  return new ethers.Wallet(formattedKey, provider);
}

// Deploy Invoice contract (for native currency)
export async function deployInvoiceContract(
  amount: number,
  merchantAddress: string,
  developerAddress: string,
  privateKey: string,
  networkId: string
): Promise<ContractDeploymentResult> {
  const network = getNetwork(networkId);
  if (!network) {
    throw new Error(`Network ${networkId} not found`);
  }

  const signer = getSigner(privateKey, networkId);

  // Properly checksum addresses
  const checksummedMerchant = ethers.getAddress(merchantAddress);
  const checksummedDeveloper = ethers.getAddress(developerAddress);

  // Convert amount to Wei (18 decimals for native currency)
  const amountWei = ethers.parseEther(amount.toString());

  // Create contract factory
  const factory = new ethers.ContractFactory(INVOICE_ABI, INVOICE_BYTECODE, signer);

  console.log('Deploying Invoice contract...');
  console.log('Amount:', amount, network.currencySymbol);
  console.log('Merchant:', checksummedMerchant);
  console.log('Developer:', checksummedDeveloper);

  // Check deployer balance before deployment
  try {
    const balance = await signer.provider.getBalance(signer.address);
    console.log('Deployer balance:', ethers.formatEther(balance), network.currencySymbol);

    if (balance === 0n) {
      throw new Error(
        `Insufficient funds: Your POS wallet has 0 ${network.currencySymbol}. ` +
        `Add some ${network.currencySymbol} for gas fees to address: ${signer.address}`
      );
    }
  } catch (error: any) {
    if (error.message.includes('Insufficient funds')) throw error;
    console.warn('Could not check balance:', error.message);
  }

  // Deploy contract with checksummed addresses
  let contract;
  try {
    // Set explicit gas limit and use RPC's gas price recommendation
    // Typical contract deployment needs 1.5-2.5M gas
    const feeData = await signer.provider.getFeeData();

    // Use RPC's suggested gas price directly
    const gasPrice = feeData.gasPrice || ethers.parseUnits('50', 'gwei');

    console.log('Gas price:', ethers.formatUnits(gasPrice, 'gwei'), 'gwei');
    console.log('Estimated cost:', ethers.formatEther(gasPrice * 2500000n), network.currencySymbol);

    contract = await factory.deploy(amountWei, checksummedMerchant, checksummedDeveloper, {
      gasLimit: 2500000n, // 2.5M gas limit
      gasPrice: gasPrice
    });
    console.log('⏳ Waiting for deployment...');

    // Wait for deployment with timeout
    const deploymentPromise = contract.waitForDeployment();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Deployment timeout after 2 minutes')), 120000)
    );

    await Promise.race([deploymentPromise, timeoutPromise]);
  } catch (error: any) {
    console.error('Deployment failed:', error);

    if (error.message?.includes('insufficient funds')) {
      throw new Error(
        `Insufficient funds for gas fees. Add ${network.currencySymbol} to your POS wallet: ${signer.address}`
      );
    }
    if (error.code === 'CALL_EXCEPTION' || error.message?.includes('missing revert data')) {
      throw new Error(
        `Contract deployment failed on ${network.name}. This could be due to:\n` +
        `1. Insufficient gas funds in POS wallet (${signer.address})\n` +
        `2. Network/RPC issues with ${network.name}\n` +
        `3. Network doesn't support this contract\n\n` +
        `Try a different network or add more ${network.currencySymbol} for gas.`
      );
    }
    throw error;
  }

  const contractAddress = await contract.getAddress();
  const deployTx = contract.deploymentTransaction();

  console.log('✅ Contract deployed at:', contractAddress);
  console.log('Transaction:', deployTx?.hash);

  return {
    contractAddress,
    transactionHash: deployTx?.hash || '',
    explorerUrl: `${network.explorerUrl}/address/${contractAddress}`,
    developerAddress: checksummedDeveloper,
  };
}

// Deploy InvoiceERC20 contract (for ERC20 tokens)
export async function deployInvoiceERC20Contract(
  amount: number,
  tokenAddress: string,
  merchantAddress: string,
  developerAddress: string,
  privateKey: string,
  networkId: string
): Promise<ContractDeploymentResult> {
  const network = getNetwork(networkId);
  if (!network) {
    throw new Error(`Network ${networkId} not found`);
  }

  const tokenInfo = getTokenInfo(networkId, tokenAddress);
  if (!tokenInfo) {
    throw new Error(`Token ${tokenAddress} not found on network ${networkId}`);
  }

  const signer = getSigner(privateKey, networkId);

  // Properly checksum all addresses
  const checksummedMerchant = ethers.getAddress(merchantAddress);
  const checksummedDeveloper = ethers.getAddress(developerAddress);
  const checksummedToken = ethers.getAddress(tokenAddress);

  // Convert amount based on token decimals
  const amountWei = ethers.parseUnits(amount.toString(), tokenInfo.decimals);

  // Create contract factory
  const factory = new ethers.ContractFactory(INVOICE_ERC20_ABI, INVOICE_ERC20_BYTECODE, signer);

  console.log('Deploying InvoiceERC20 contract...');
  console.log('Amount:', amount, tokenInfo.symbol);
  console.log('Token:', checksummedToken);
  console.log('Merchant:', checksummedMerchant);
  console.log('Developer:', checksummedDeveloper);

  // Check deployer balance before deployment
  try {
    const balance = await signer.provider.getBalance(signer.address);
    console.log('Deployer balance:', ethers.formatEther(balance), network.currencySymbol);

    if (balance === 0n) {
      throw new Error(
        `Insufficient funds: Your POS wallet has 0 ${network.currencySymbol}. ` +
        `Add some ${network.currencySymbol} for gas fees to address: ${signer.address}`
      );
    }
  } catch (error: any) {
    if (error.message.includes('Insufficient funds')) throw error;
    console.warn('Could not check balance:', error.message);
  }

  // Deploy contract with checksummed addresses
  let contract;
  try {
    // Set explicit gas limit and use RPC's gas price recommendation
    // ERC20 contract is larger, needs 2.5-3.5M gas
    const feeData = await signer.provider.getFeeData();

    // Use RPC's suggested gas price directly
    const gasPrice = feeData.gasPrice || ethers.parseUnits('50', 'gwei');

    console.log('Gas price:', ethers.formatUnits(gasPrice, 'gwei'), 'gwei');
    console.log('Estimated cost:', ethers.formatEther(gasPrice * 3500000n), network.currencySymbol);

    contract = await factory.deploy(
      amountWei,
      checksummedMerchant,
      checksummedDeveloper,
      checksummedToken,
      {
        gasLimit: 3500000n, // 3.5M gas limit
        gasPrice: gasPrice
      }
    );
    console.log('⏳ Waiting for deployment...');

    // Wait for deployment with timeout
    const deploymentPromise = contract.waitForDeployment();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Deployment timeout after 2 minutes')), 120000)
    );

    await Promise.race([deploymentPromise, timeoutPromise]);
  } catch (error: any) {
    console.error('ERC20 deployment failed:', error);

    if (error.message?.includes('insufficient funds')) {
      throw new Error(
        `Insufficient funds for gas fees. Add ${network.currencySymbol} to your POS wallet: ${signer.address}`
      );
    }
    if (error.code === 'CALL_EXCEPTION' || error.message?.includes('missing revert data')) {
      throw new Error(
        `ERC20 contract deployment failed on ${network.name}. This could be due to:\n` +
        `1. Insufficient gas funds in POS wallet (${signer.address})\n` +
        `2. Network/RPC issues with ${network.name}\n` +
        `3. Token ${checksummedToken} not compatible with this network\n\n` +
        `Try a different network or add more ${network.currencySymbol} for gas.`
      );
    }
    throw error;
  }

  const contractAddress = await contract.getAddress();
  const deployTx = contract.deploymentTransaction();

  console.log('✅ ERC20 Contract deployed at:', contractAddress);
  console.log('Transaction:', deployTx?.hash);

  return {
    contractAddress,
    transactionHash: deployTx?.hash || '',
    explorerUrl: `${network.explorerUrl}/address/${contractAddress}`,
    developerAddress: checksummedDeveloper,
  };
}

// Check invoice status (native currency)
export async function checkInvoiceStatus(
  contractAddress: string,
  networkId: string
): Promise<InvoiceStatus> {
  const network = getNetwork(networkId);
  if (!network) {
    throw new Error(`Network ${networkId} not found`);
  }

  const provider = getProvider(networkId);
  const contract = new ethers.Contract(contractAddress, INVOICE_ABI, provider);

  try {
    // Get invoice details
    const details = await contract.getInvoiceDetails();
    const [merchant, developer, invoiceAmount, amountReceived, statusEnum, balance] = details;

    // Status enum: 0=PENDING, 1=UNDERPAID, 2=PAID, 3=OVERPAID, 4=CANCELLED
    const statusNames = ['PENDING', 'UNDERPAID', 'PAID', 'OVERPAID', 'CANCELLED'];
    const statusName = statusNames[Number(statusEnum)] || 'PENDING';

    const invoiceAmountEth = Number(ethers.formatEther(invoiceAmount));
    const amountReceivedEth = Number(ethers.formatEther(amountReceived));
    const remaining = Math.max(0, invoiceAmountEth - amountReceivedEth);

    // For native currency, override status based on amountReceived
    // After auto-distribution, balance becomes 0, but amountReceived counter persists
    let actualStatus = statusName;
    if (amountReceivedEth >= invoiceAmountEth) {
      actualStatus = amountReceivedEth > invoiceAmountEth ? 'OVERPAID' : 'PAID';
    }

    return {
      status: actualStatus as any,
      isPaid: actualStatus === 'PAID' || actualStatus === 'OVERPAID',
      amountReceived: amountReceivedEth,
      amountRemaining: remaining,
      contractBalance: Number(ethers.formatEther(balance)),
      currency: network.currencySymbol,
      chainId: network.chainId,
    };
  } catch (error) {
    console.error('Error checking invoice status:', error);
    throw error;
  }
}

// Check ERC20 invoice status
export async function checkERC20InvoiceStatus(
  contractAddress: string,
  networkId: string
): Promise<InvoiceStatus> {
  const network = getNetwork(networkId);
  if (!network) {
    throw new Error(`Network ${networkId} not found`);
  }

  const provider = getProvider(networkId);
  const contract = new ethers.Contract(contractAddress, INVOICE_ERC20_ABI, provider);

  try {
    // Get invoice details
    const details = await contract.getInvoiceDetails();
    const [merchant, developer, deployer, tokenAddr, invoiceAmount, contractBalance, statusEnum, distributedAt] = details;

    // Get token info
    const tokenContract = new ethers.Contract(tokenAddr, ERC20_ABI, provider);
    const [symbol, decimals] = await Promise.all([
      tokenContract.symbol(),
      tokenContract.decimals(),
    ]);

    // Status enum: 0=PENDING, 1=UNDERPAID, 2=PAID, 3=OVERPAID, 4=DISTRIBUTED, 5=CANCELLED
    const statusNames = ['PENDING', 'UNDERPAID', 'PAID', 'OVERPAID', 'DISTRIBUTED', 'CANCELLED'];
    const statusName = statusNames[Number(statusEnum)] || 'PENDING';

    const invoiceAmountFormatted = Number(ethers.formatUnits(invoiceAmount, decimals));
    const balanceFormatted = Number(ethers.formatUnits(contractBalance, decimals));
    const remaining = Math.max(0, invoiceAmountFormatted - balanceFormatted);

    // Check if distribution has occurred (distributedAt > 0 or status is DISTRIBUTED)
    const hasBeenDistributed = Number(distributedAt) > 0 || statusName === 'DISTRIBUTED';

    // Override status based on actual state
    let actualStatus = statusName;
    if (hasBeenDistributed) {
      actualStatus = 'DISTRIBUTED';
    } else if (balanceFormatted >= invoiceAmountFormatted && statusName !== 'CANCELLED') {
      actualStatus = balanceFormatted > invoiceAmountFormatted ? 'OVERPAID' : 'PAID';
    }

    const needsDistribution = balanceFormatted >= invoiceAmountFormatted &&
                             !hasBeenDistributed &&
                             statusName !== 'CANCELLED';

    return {
      status: actualStatus as any,
      isPaid: actualStatus === 'PAID' || actualStatus === 'OVERPAID' || actualStatus === 'DISTRIBUTED',
      amountReceived: balanceFormatted,
      amountRemaining: remaining,
      contractBalance: balanceFormatted,
      currency: symbol,
      chainId: network.chainId,
      needsDistribution,
    };
  } catch (error) {
    console.error('Error checking ERC20 invoice status:', error);
    throw error;
  }
}

// Distribute ERC20 tokens (call distribute() on contract)
export async function distributeERC20Payment(
  contractAddress: string,
  privateKey: string,
  networkId: string
): Promise<{ transactionHash: string }> {
  const signer = getSigner(privateKey, networkId);
  const contract = new ethers.Contract(contractAddress, INVOICE_ERC20_ABI, signer);

  console.log('Calling distribute() on ERC20 contract...');
  const tx = await contract.distribute();
  const receipt = await tx.wait();

  console.log('✅ Distribution complete:', receipt.hash);

  return {
    transactionHash: receipt.hash,
  };
}

// Pay invoice with MetaMask (for customer)
export async function payInvoiceWithWallet(
  contractAddress: string,
  amount: number,
  isErc20: boolean,
  tokenAddress?: string,
  networkId?: string
): Promise<{ transactionHash: string }> {
  if (!window.ethereum) {
    throw new Error('MetaMask not installed');
  }

  const provider = new ethers.BrowserProvider(window.ethereum as any);
  const signer = await provider.getSigner();

  if (isErc20 && tokenAddress) {
    // Pay with ERC20 token
    const network = getNetwork(networkId || 'polygon');
    const tokenInfo = getTokenInfo(networkId || 'polygon', tokenAddress);

    if (!tokenInfo) {
      throw new Error('Token not found');
    }

    const amountWei = ethers.parseUnits(amount.toString(), tokenInfo.decimals);
    const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, signer);

    // For V3.0: Just send tokens to contract address
    const erc20Interface = new ethers.Interface([
      'function transfer(address to, uint256 amount) returns (bool)'
    ]);

    const tokenWithTransfer = new ethers.Contract(tokenAddress, erc20Interface, signer);
    const tx = await tokenWithTransfer.transfer(contractAddress, amountWei);
    const receipt = await tx.wait();

    return { transactionHash: receipt.hash };
  } else {
    // Pay with native currency
    const amountWei = ethers.parseEther(amount.toString());
    const tx = await signer.sendTransaction({
      to: contractAddress,
      value: amountWei,
    });
    const receipt = await tx.wait();

    return { transactionHash: receipt.hash };
  }
}

// Generate a unique intent ID
export function generateIntentId(): string {
  return `intent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
