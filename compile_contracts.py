#!/usr/bin/env python3
"""
Recompile Invoice Contracts for AVES Compatibility
Solidity 0.8.19 + paris EVM (no PUSH0 opcode)
"""

import json
import os

try:
    from solcx import compile_files, install_solc, set_solc_version, get_installed_solc_versions
except ImportError:
    print("❌ py-solc-x not installed!")
    print("   Run: pip install py-solc-x")
    exit(1)

print("=" * 70)
print(" RECOMPILING CONTRACTS FOR AVES COMPATIBILITY")
print("=" * 70)

# Install Solidity 0.8.19 if needed
print("\n📥 Checking Solidity 0.8.19...")
installed = get_installed_solc_versions()
if '0.8.19' not in [str(v) for v in installed]:
    print("   Installing Solidity 0.8.19...")
    install_solc('0.8.19')
    print("   ✅ Installed!")
else:
    print("   ✅ Already installed")

# Set version
set_solc_version('0.8.19')
print("   Using: 0.8.19")

# Check if contract files exist
contract_files = [
    'contract/Invoice.sol',
    'contract/InvoiceERC20.sol'
]

missing = [f for f in contract_files if not os.path.exists(f)]
if missing:
    print(f"\n❌ Contract files not found:")
    for f in missing:
        print(f"   - {f}")
    print("\n💡 Make sure you have:")
    print("   ./contract/Invoice.sol")
    print("   ./contract/InvoiceERC20.sol")
    exit(1)

print(f"\n✅ Found contract files")

# Compile with paris EVM (no PUSH0)
print(f"\n🔨 Compiling contracts...")
print(f"   Solidity: 0.8.19")
print(f"   EVM: paris (no PUSH0)")
print(f"   Optimizer: Enabled (200 runs)")

try:
    compiled = compile_files(
        contract_files,
        output_values=['abi', 'bin', 'bin-runtime'],
        solc_version='0.8.19',
        evm_version='paris',  # Critical for AVES compatibility
        optimize=True,
        optimize_runs=200
    )
except Exception as e:
    print(f"\n❌ Compilation failed: {e}")
    print("\n💡 Check your Solidity files for syntax errors")
    exit(1)

print(f"   ✅ Compilation successful!")

# Save Invoice contract
print(f"\n💾 Saving Invoice artifacts...")
invoice_key = 'contract/Invoice.sol:Invoice'

if invoice_key in compiled:
    # Save ABI
    with open('contract/Invoice.abi', 'w') as f:
        json.dump(compiled[invoice_key]['abi'], f, indent=2)
    print(f"   ✅ Saved Invoice.abi")
    
    # Save Bytecode
    bytecode = compiled[invoice_key]['bin']
    with open('contract/Invoice.bin', 'w') as f:
        f.write(bytecode)
    print(f"   ✅ Saved Invoice.bin ({len(bytecode)} bytes)")
else:
    print(f"   ⚠️  Invoice contract not found in compilation output")
    print(f"   Available: {list(compiled.keys())}")

# Save InvoiceERC20 contract
print(f"\n💾 Saving InvoiceERC20 artifacts...")
erc20_key = 'contract/InvoiceERC20.sol:InvoiceERC20'

if erc20_key in compiled:
    # Save ABI
    with open('contract/InvoiceERC20.abi', 'w') as f:
        json.dump(compiled[erc20_key]['abi'], f, indent=2)
    print(f"   ✅ Saved InvoiceERC20.abi")
    
    # Save Bytecode
    bytecode = compiled[erc20_key]['bin']
    with open('contract/InvoiceERC20.bin', 'w') as f:
        f.write(bytecode)
    print(f"   ✅ Saved InvoiceERC20.bin ({len(bytecode)} bytes)")
    
    # Check for PUSH0 opcode (0x5f)
    push0_count = bytecode.count('5f')
    if push0_count > 100:  # Some 5f is normal, but not hundreds
        print(f"\n   ⚠️  WARNING: Found {push0_count} '5f' sequences in bytecode")
        print(f"   This might indicate PUSH0 opcode is still present!")
        print(f"   EVM version may not have been set correctly")
    else:
        print(f"\n   ✅ Bytecode looks good (minimal 5f sequences)")
else:
    print(f"   ⚠️  InvoiceERC20 contract not found in compilation output")
    print(f"   Available: {list(compiled.keys())}")

print("\n" + "=" * 70)
print(" COMPILATION COMPLETE")
print("=" * 70)

print("\n✅ All artifacts saved to ./contract/")
print("\n📋 Next steps:")
print("   1. Restart your app: python app.py")
print("   2. Test deployment on AVES")
print("   3. Check gas usage (should be ~850K, not 10M)")

print("\n🔍 Verify no PUSH0:")
print("   xxd contract/InvoiceERC20.bin | head -20")
print("   (Should see very few '5f' bytes)\n")