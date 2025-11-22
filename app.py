"""
Multi-Network Invoice Payment Middleware API with ERC20 Support
Supports multiple EVM networks and ERC20 token payments
"""

from flask import Flask, request, jsonify, render_template_string, abort, render_template
from flask_cors import CORS
from invoice_manager_multi import MultiNetworkInvoiceManager
from network_config import (
    get_network,
    get_token_info,
    is_native_token,
    list_all_networks,
    list_network_tokens
)
import secrets
import time
import os
from datetime import datetime
from typing import Dict, Optional
import hashlib
import hmac
from functools import wraps
import requests
import threading
from dotenv import load_dotenv
import json
import decimal

# Convert Decimal objects to float for JSON serialization
def convert_decimals(obj):
    if isinstance(obj, dict):
        return {k: convert_decimals(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [convert_decimals(i) for i in obj]
    elif isinstance(obj, decimal.Decimal):
        return float(obj)
    else:
        return obj

app = Flask(__name__)
CORS(app)
load_dotenv()

# ===== CONFIGURATION =====
DEFAULT_NETWORK = os.getenv("DEFAULT_NETWORK", "polygon-amoy")
DEVELOPER_ADDRESS = os.getenv("DEVELOPER_ADDRESS")
MERCHANT_ADDRESS = os.getenv("MERCHANT_ADDRESS")
POS_PRIVATE_KEY = os.getenv("POS_PRIVATE_KEY")
API_SECRET_KEY = os.getenv("API_SECRET_KEY")
API_KEY = os.getenv("API_KEY")

# Intent storage (use Redis/PostgreSQL in production)
payment_intents: Dict[str, dict] = {}

# Intent expiration time (15 minutes)
INTENT_EXPIRY_SECONDS = int(os.getenv("INTENT_EXPIRY_SECONDS", 900))

# Monitoring settings
MONITORING_INTERVAL = int(os.getenv("MONITORING_INTERVAL", 10))
monitoring_active = False

# Network managers cache
network_managers: Dict[str, MultiNetworkInvoiceManager] = {}


def get_or_create_manager(network_name: str) -> MultiNetworkInvoiceManager:
    """Get or create invoice manager for a specific network"""
    if network_name not in network_managers:
        network_managers[network_name] = MultiNetworkInvoiceManager(
            network_name,
            DEVELOPER_ADDRESS,
            POS_PRIVATE_KEY
        )
    return network_managers[network_name]


# ===== AUTHENTICATION =====

def require_api_key(f):
    """Decorator to require API key for protected endpoints"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization')

        if not auth_header:
            return jsonify({"error": "Missing Authorization header"}), 401

        try:
            scheme, token = auth_header.split()
            if scheme.lower() != 'bearer':
                return jsonify({"error": "Invalid authorization scheme. Use 'Bearer'"}), 401

            if not hmac.compare_digest(token, API_KEY):
                return jsonify({"error": "Invalid API key"}), 401

        except ValueError:
            return jsonify({"error": "Invalid Authorization header format. Use 'Bearer YOUR_API_KEY'"}), 401

        return f(*args, **kwargs)
    return decorated_function


# ===== HELPER FUNCTIONS =====

def generate_intent_id() -> str:
    """Generate a unique payment intent ID"""
    return secrets.token_urlsafe(16)


def sign_intent(intent_id: str, amount: float, timestamp: int) -> str:
    """Sign a payment intent with HMAC"""
    message = f"{intent_id}:{amount}:{timestamp}"
    signature = hmac.new(
        API_SECRET_KEY.encode(),
        message.encode(),
        hashlib.sha256
    ).hexdigest()
    return signature


def cleanup_expired_intents():
    """
    Remove expired payment intents

    V3.0 ONLY - No legacy V2.0 support
    """
    current_time = int(time.time())

    # Find expired intents
    expired_ids = [
        intent_id for intent_id, intent in payment_intents.items()
        if current_time > intent['expires_at']
    ]

    # Cleanup
    for intent_id in expired_ids:
        del payment_intents[intent_id]

    if expired_ids:
        print(f"🗑️  Cleaned up {len(expired_ids)} expired intent(s)")


def send_webhook(callback_url: str, event: str, data: dict):
    """Send webhook notification in background thread"""
    def _send():
        try:
            payload = {
                "event": event,
                "timestamp": int(time.time()),
                **convert_decimals(data)
            }

            # Serialize payload to JSON bytes consistently
            payload_bytes = json.dumps(payload, separators=(',', ':'), sort_keys=True).encode()

            # Sign the webhook payload
            signature = hmac.new(
                API_SECRET_KEY.encode(),
                payload_bytes,
                hashlib.sha256
            ).hexdigest()

            headers = {
                "Content-Type": "application/json",
                "X-Webhook-Signature": signature,
                "User-Agent": "InvoiceAPI/2.0"
            }

            response = requests.post(callback_url, data=payload_bytes, headers=headers, timeout=10)

            if response.status_code == 200:
                print(f"✓ Webhook sent successfully: {callback_url}")
            else:
                print(f"⚠️  Webhook returned status {response.status_code}: {callback_url}")

        except requests.exceptions.Timeout:
            print(f"✗ Webhook timeout: {callback_url}")
        except requests.exceptions.ConnectionError:
            print(f"✗ Webhook connection error: {callback_url}")
        except Exception as e:
            print(f"✗ Webhook error: {e}")

    # Send in background thread
    thread = threading.Thread(target=_send)
    thread.daemon = True
    thread.start()


def check_and_notify_payment(intent_id: str) -> Optional[dict]:
    """
    Check payment status and send webhook if paid

    V3.0: For ERC20 payments, automatically calls distribute() when tokens are received
    
    FIXES:
    - Validates network config exists before checking
    - Verifies RPC URL is accessible
    - Adds detailed error logging for RPC issues
    - Handles network manager initialization errors
    """
    intent = payment_intents.get(intent_id)
    if not intent:
        print(f"⚠️  Intent {intent_id} not found in storage")
        return None

    network_name = intent.get('network')
    if not network_name:
        print(f"❌ No network specified for intent {intent_id}")
        return None

    try:
        # Step 1: Validate network configuration exists
        network_config = get_network(network_name)
        if not network_config:
            print(f"❌ Network config not found for: {network_name}")
            print(f"   Available networks: {', '.join([n['id'] for n in list_all_networks()])}")
            return None
        
        # Step 2: Get or create manager with error handling
        try:
            manager = get_or_create_manager(network_name)
        except Exception as e:
            print(f"❌ Failed to initialize manager for {network_name}: {e}")
            import traceback
            traceback.print_exc()
            return None
        
        # Step 3: Check invoice status
        print(f"🔍 Checking payment status:")
        print(f"   Intent: {intent_id}")
        print(f"   Network: {network_name}")
        print(f"   Contract: {intent['contract_address']}")
        print(f"   RPC: {network_config.rpc_url[:60]}...")
        
        status = manager.check_invoice(
            intent['contract_address'], 
            intent.get('is_erc20', False)
        )
        
        print(f"✅ Status check successful: {status.get('status', 'UNKNOWN')}")

    except Exception as e:
        error_msg = str(e)
        print(f"\n❌ Error checking payment status for intent {intent_id}")
        print(f"   Error: {error_msg}")
        print(f"   Contract: {intent['contract_address']}")
        print(f"   Network: {network_name}")
        
        # Detailed diagnostics
        import traceback
        print(f"\n   📋 Full traceback:")
        traceback.print_exc()
        
        # Check error type
        if any(keyword in error_msg.lower() for keyword in ['rpc', 'connection', 'timeout', 'refused']):
            print(f"\n   ⚠️  RPC CONNECTION ISSUE DETECTED")
            try:
                network_config = get_network(network_name)
                if network_config:
                    print(f"   RPC URL: {network_config.rpc_url}")
                    print(f"   Chain ID: {network_config.chain_id}")
                    print(f"\n   💡 Possible causes:")
                    print(f"      1. RPC endpoint is down or rate-limited")
                    print(f"      2. Network connectivity issues")
                    print(f"      3. Invalid RPC URL in network_config.py")
                    print(f"      4. Firewall blocking the connection")
            except:
                pass
        
        elif 'contract' in error_msg.lower():
            print(f"\n   ⚠️  CONTRACT INTERACTION ISSUE")
            print(f"   💡 Possible causes:")
            print(f"      1. Contract not deployed at this address")
            print(f"      2. Wrong ABI being used")
            print(f"      3. Contract is on a different network")
            
        return None

    try:
        # Step 4: Handle ERC20 distribution if needed
        if intent.get('is_erc20') and status.get('needs_distribution'):
            try:
                print(f"\n🚀 Auto-distributing ERC20 payment for intent {intent_id}")
                print(f"   Contract: {intent['contract_address']}")
                print(f"   Balance: {status['contract_balance']} {status['currency']}")

                distribution_result = manager.distribute_erc20_payment(intent['contract_address'])

                print(f"✅ Distribution successful!")
                print(f"   TX: {distribution_result['transaction_hash']}")
                print(f"   Merchant: {distribution_result['merchant_amount']} {distribution_result['token_symbol']}")
                print(f"   Developer: {distribution_result['developer_amount']} {distribution_result['token_symbol']}")

                # Re-check status after distribution
                status = manager.check_invoice(intent['contract_address'], intent.get('is_erc20', False))

            except Exception as e:
                print(f"❌ Distribution failed for intent {intent_id}: {e}")
                # Don't fail the whole check - just log and continue
                import traceback
                traceback.print_exc()

        # Step 5: Handle payment confirmation and webhooks
        if status['is_paid'] and not intent.get('notified'):
            intent['notified'] = True
            intent['status'] = 'completed'
            intent['completed_at'] = int(time.time())

            print(f"\n💰 PAYMENT CONFIRMED for intent {intent_id}!")
            
            # Send webhook if callback_url provided
            if intent.get('callback_url'):
                webhook_data = {
                    "intent_id": intent_id,
                    "contract_address": intent['contract_address'],
                    "network": intent['network'],
                    "chain_id": status['chain_id'],
                    "amount": intent['amount'],
                    "amount_received": status.get('amount_received', status.get('amount_received_eth', 0)),
                    "currency": intent['currency'],
                    "token_address": intent.get('token_address'),
                    "merchant_address": intent['merchant_address'],
                    "transaction_status": status['status'],
                    "metadata": intent.get('metadata', {})
                }
                send_webhook(intent['callback_url'], 'payment.confirmed', webhook_data)
                print(f"🎣 Webhook triggered for {intent_id}")

        return status

    except Exception as e:
        print(f"❌ Error in payment notification logic: {e}")
        import traceback
        traceback.print_exc()
        return None


def background_monitor():
    """Background thread that monitors all pending payment intents"""
    global monitoring_active
    monitoring_active = True

    print("🔍 Background monitoring started")
    print(f"   Checking all intents every {MONITORING_INTERVAL} seconds")

    while monitoring_active:
        try:
            # Get all pending intents
            pending_intents = [
                (intent_id, intent)
                for intent_id, intent in payment_intents.items()
                if intent['status'] == 'pending' and not intent.get('notified')
            ]

            if pending_intents:
                print(f"📡 Monitoring {len(pending_intents)} pending intent(s)...")

                for intent_id, intent in pending_intents:
                    # Skip expired intents
                    if int(time.time()) > intent['expires_at']:
                        intent['status'] = 'expired'
                        print(f"⏱️  Intent {intent_id} expired")
                        continue

                    # Check payment status
                    check_and_notify_payment(intent_id)

            # Cleanup expired intents
            cleanup_expired_intents()

            # Wait before next check
            time.sleep(MONITORING_INTERVAL)

        except Exception as e:
            print(f"Error in background monitor: {e}")
            time.sleep(MONITORING_INTERVAL)

    print("🔍 Background monitoring stopped")


def start_background_monitor():
    """Start the background monitoring thread"""
    monitor_thread = threading.Thread(target=background_monitor, daemon=True)
    monitor_thread.start()
    return monitor_thread


# ===== API ENDPOINTS =====

@app.route('/', methods=['GET'])
def index():
    """Redirect to merchant dashboard"""
    from flask import redirect
    return redirect('/merchant')


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    try:
        return jsonify({
            "status": "healthy",
            "active_intents": len(payment_intents),
            "supported_networks": len(list_all_networks()),
            "default_network": DEFAULT_NETWORK,
            "api_version": "2.0.0",
            "features": ["multi-network", "erc20-support", "merchant-dashboard"],
            "timestamp": int(time.time())
        }), 200

    except Exception as e:
        return jsonify({
            "status": "unhealthy",
            "error": str(e),
            "timestamp": int(time.time())
        }), 503


@app.route('/networks', methods=['GET'])
def list_networks():
    """List all supported networks"""
    networks = list_all_networks()
    return jsonify({
        "networks": networks,
        "count": len(networks)
    }), 200


@app.route('/networks/<network_name>/tokens', methods=['GET'])
def list_tokens(network_name: str):
    """List supported tokens for a network"""
    tokens = list_network_tokens(network_name)

    if not tokens:
        return jsonify({"error": f"Network '{network_name}' not found"}), 404

    return jsonify({
        "network": network_name,
        "tokens": tokens,
        "count": len(tokens)
    }), 200


@app.route('/intents', methods=['POST'])
@require_api_key
def create_payment_intent():
    """
    Create a new payment intent (PROTECTED)

    Headers:
        Authorization: Bearer YOUR_API_KEY

    Body:
        {
            "amount": 0.1,
            "network": "polygon",  // optional, defaults to DEFAULT_NETWORK
            "token_address": "0x...",  // optional, null/omit for native currency
            "merchant_id": "optional",
            "callback_url": "https://yourserver.com/webhook",
            "metadata": {}
        }
    """
    cleanup_expired_intents()

    if not MERCHANT_ADDRESS:
        return jsonify({"error": "MERCHANT_ADDRESS not configured"}), 503

    try:
        data = request.get_json()

        if not data or 'amount' not in data:
            return jsonify({"error": "Missing required field: amount"}), 400

        amount = float(data['amount'])

        if amount <= 0:
            return jsonify({"error": "Amount must be greater than 0"}), 400

        # Get network (default to configured network)
        network_name = data.get('network', DEFAULT_NETWORK)
        network_config = get_network(network_name)

        if not network_config:
            return jsonify({"error": f"Unsupported network: {network_name}"}), 400

        # Get token address (None for native currency)
        token_address = data.get('token_address')

        # Validate token if provided
        if token_address and token_address != "0x0000000000000000000000000000000000000000":
            token_info = get_token_info(network_name, token_address)
            if not token_info:
                return jsonify({"error": f"Token not supported on {network_name}"}), 400
            currency = token_info.symbol
            is_erc20 = True
        else:
            token_address = None
            currency = network_config.currency_symbol
            is_erc20 = False

        # Generate intent
        intent_id = generate_intent_id()
        timestamp = int(time.time())
        expires_at = timestamp + INTENT_EXPIRY_SECONDS

        print(f"[{intent_id}] Creating payment intent...")
        print(f"   Network: {network_config.name}")
        print(f"   Amount: {amount} {currency}")
        print(f"   Type: {'ERC20' if is_erc20 else 'Native'}")

        # Get or create manager for this network
        manager = get_or_create_manager(network_name)

        # Deploy contract
        invoice = manager.create_invoice(
            invoice_amount=amount,
            token_address=token_address,
            merchant_address=MERCHANT_ADDRESS,
            private_key=POS_PRIVATE_KEY
        )

        # Sign intent
        signature = sign_intent(intent_id, amount, timestamp)

        # Store intent
        payment_intents[intent_id] = {
            "intent_id": intent_id,
            "amount": amount,
            "network": network_name,
            "chain_id": network_config.chain_id,
            "currency": currency,
            "token_address": token_address,
            "is_erc20": is_erc20,
            "contract_address": invoice['contract_address'],
            "transaction_hash": invoice['transaction_hash'],
            "merchant_address": MERCHANT_ADDRESS,
            "developer_address": invoice['developer_address'],
            "merchant_id": data.get('merchant_id', 'default'),
            "metadata": data.get('metadata', {}),
            "callback_url": data.get('callback_url'),
            "created_at": timestamp,
            "expires_at": expires_at,
            "signature": signature,
            "status": "pending",
            "notified": False
        }

        payment_url = f"{request.host_url}p/{intent_id}"

        print(f"✓ Intent created: {intent_id}")
        print(f"  Contract: {invoice['contract_address']}")
        print(f"  Explorer: {invoice.get('explorer_url', 'N/A')}")

        return jsonify({
            "intent_id": intent_id,
            "amount": amount,
            "currency": currency,
            "network": network_name,
            "chain_id": network_config.chain_id,
            "token_address": token_address,
            "is_erc20": is_erc20,
            "contract_address": invoice['contract_address'],
            "payment_url": payment_url,
            "merchant_address": MERCHANT_ADDRESS,
            "expires_at": expires_at,
            "expires_in_seconds": INTENT_EXPIRY_SECONDS,
            "signature": signature,
            "timestamp": timestamp,
            "transaction_hash": invoice['transaction_hash'],
            "explorer_url": invoice.get('explorer_url')
        }), 201

    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        print(f"Error creating intent: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": "Failed to create payment intent", "details": str(e)}), 500


@app.route('/p/<intent_id>', methods=['GET'])
def payment_page(intent_id: str):
    """Render payment page"""
    cleanup_expired_intents()

    intent = payment_intents.get(intent_id)

    if not intent:
        abort(404)

    # Check expiry
    current_time = int(time.time())
    if current_time > intent['expires_at']:
        intent['status'] = 'expired'
        abort(410)

    # Check payment status
    status = check_and_notify_payment(intent_id)

    if not status:
        status = {
            "status": "PENDING",
            "is_paid": False,
            "amount_received": 0,
            "amount_remaining": intent['amount']
        }

    # Calculate time remaining
    time_remaining = max(0, intent['expires_at'] - current_time)
    minutes_remaining = time_remaining // 60
    seconds_remaining = time_remaining % 60

    return render_template(
        "payment_multi.html",
        intent=intent,
        status=status,
        minutes_remaining=minutes_remaining,
        seconds_remaining=seconds_remaining,
        time_remaining=time_remaining
    )


@app.route('/intents/<intent_id>', methods=['GET'])
def get_payment_intent(intent_id: str):
    """Get payment intent status"""
    cleanup_expired_intents()

    intent = payment_intents.get(intent_id)

    if not intent:
        return jsonify({"error": "Payment intent not found"}), 404

    # Check if expired
    current_time = int(time.time())
    if current_time > intent['expires_at']:
        intent['status'] = 'expired'

    # Check and notify payment
    status = check_and_notify_payment(intent_id)

    return jsonify({
        "intent_id": intent['intent_id'],
        "amount": intent['amount'],
        "currency": intent['currency'],
        "network": intent['network'],
        "chain_id": intent['chain_id'],
        "token_address": intent.get('token_address'),
        "is_erc20": intent.get('is_erc20', False),
        "contract_address": intent['contract_address'],
        "merchant_address": intent['merchant_address'],
        "status": intent['status'],
        "invoice_status": status,
        "created_at": intent['created_at'],
        "expires_at": intent['expires_at'],
        "time_remaining": max(0, intent['expires_at'] - current_time),
        "is_expired": current_time > intent['expires_at'],
        "metadata": intent.get('metadata', {})
    }), 200


@app.route('/merchant', methods=['GET'])
def merchant_dashboard():
    """Render merchant dashboard"""
    return render_template('merchant_dashboard.html')


@app.route('/merchant_pos', methods=['GET'])
def merchant_pos():
    """Render POS-style merchant interface with embedded API key"""
    return render_template('merchant_pos.html', api_key=API_KEY)


@app.route('/merchant/intents', methods=['GET'])
def merchant_list_intents():
    """List all payment intents for merchant dashboard"""
    cleanup_expired_intents()

    # Sort by created_at descending
    intents_list = sorted(
        payment_intents.values(),
        key=lambda x: x['created_at'],
        reverse=True
    )

    # Limit to last 50
    intents_list = intents_list[:50]

    return jsonify({
        "intents": intents_list,
        "count": len(intents_list),
        "total": len(payment_intents)
    }), 200


if __name__ == '__main__':
    print("\n" + "=" * 80)
    print(" MULTI-NETWORK INVOICE PAYMENT API WITH ERC20 SUPPORT")
    print("=" * 80)

    if not POS_PRIVATE_KEY:
        print("\n⚠️  WARNING: POS_PRIVATE_KEY not set!")
        exit(1)

    if not MERCHANT_ADDRESS:
        print("\n⚠️  WARNING: MERCHANT_ADDRESS not set!")
        exit(1)

    print(f"\n✓ Default Network: {DEFAULT_NETWORK}")
    print(f"✓ Developer Address: {DEVELOPER_ADDRESS}")
    print(f"✓ Merchant Address: {MERCHANT_ADDRESS}")
    print(f"✓ Supported Networks: {len(list_all_networks())}")

    print(f"\n🌐 Networks:")
    for network in list_all_networks()[:5]:
        print(f"   - {network['name']} ({network['id']})")
    print(f"   ... and {max(0, len(list_all_networks()) - 5)} more")

    print(f"\n📋 Endpoints:")
    print(f"   GET    /networks")
    print(f"   GET    /networks/:network/tokens")
    print(f"   POST   /intents (🔒 requires API key)")
    print(f"   GET    /p/:id")
    print(f"   GET    /intents/:id")
    print(f"   GET    /health")

    print("\n" + "=" * 80 + "\n")

    # Start background monitoring
    monitor_thread = start_background_monitor()

    try:
        app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=False)
    except KeyboardInterrupt:
        print("\n\n⏹️  Shutting down...")
        monitoring_active = False
        print("✓ Server stopped")
