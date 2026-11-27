const fs = require("fs");
const p = "frontend/src/components/PosBilling.jsx";
let s = fs.readFileSync(p, "utf8");

if (!s.includes("paymentConfirmed")) {
  s = s.replace(
    'const[completedInvoice,setCompletedInvoice]=',
    'const[paymentConfirmed,setPaymentConfirmed]=useState(false);const[completedInvoice,setCompletedInvoice]='
  );

  s = s.replace(
    'const handleCheckout=',
    'useEffect(()=>{setPaymentConfirmed(false);},[paymentMode,finalPayable,cart.length]);const handleConfirmPayment=async()=>{setPaymentConfirmed(true);if(String(paymentMode).toUpperCase()==="UPI"){try{await fetch("/api/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:false,amount:0,upiId:(counterUpiId||"sdivyansh442-3@oksbi").trim(),storeName:"Clothing POS",invoiceNumber:""})});}catch{}}};const handleCheckout='
  );

  const gateUi = paymentMode === "UPI"
    ? '<div className="mb-2 p-2.5 rounded-xl border bg-amber-50/70 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-gray-800">{paymentConfirmed?"UPI Payment Confirmed":"Confirm UPI before printing"}</span><button type="button" onClick={handleConfirmPayment} className={"touch-btn px-3 py-1.5 rounded-lg text-xs font-bold "+(paymentConfirmed?"bg-emerald-700 text-white":"bg-amber-600 text-white")}>{paymentConfirmed?"UPI Confirmed ✓":"Confirm UPI Payment"}</button></div>'
    : '<div className="mb-2 p-2.5 rounded-xl border bg-amber-50/70 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-gray-800">{paymentConfirmed?"Manual Payment Confirmed":"Manual confirmation required"}</span><button type="button" onClick={handleConfirmPayment} className={"touch-btn px-3 py-1.5 rounded-lg text-xs font-bold "+(paymentConfirmed?"bg-emerald-700 text-white":"bg-gray-900 text-white")}>{paymentConfirmed?"Cash Confirmed ✓":"Confirm Cash Manual"}</button></div>';

  // Build dynamic mode-aware JSX block cleanly
  const dynamicGate = '{paymentMode==="UPI"?(<div className="mb-2 p-2.5 rounded-xl border bg-amber-50/70 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-gray-800">{paymentConfirmed?"UPI Payment Confirmed":"Confirm UPI payment first"}</span><button type="button" onClick={handleConfirmPayment} className={"touch-btn px-3
