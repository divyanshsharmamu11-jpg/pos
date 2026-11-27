import React, { useEffect, useState } from "react";

export default function CustomerQrDisplay() {
  const [state, setState] = useState({
    active: false,
    amount: 0,
    upiId: "sdivyansh442-3@oksbi",
    storeName: "Clothing POS",
    invoiceNumber: ""
  });

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/display");
        if (res.ok && alive) setState(await res.json());
      } catch {}
    };
    poll();
    const id = setInterval(poll, 1200);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const upiUri = "upi://pay?pa=" +
    encodeURIComponent(state.upiId || "sdivyansh442-3@oksbi") +
    "&pn=" + encodeURIComponent(state.storeName || "Clothing POS") +
    "&am=" + Number(state.amount || 0).toFixed(2) +
    "&cu=INR";
  const qrImgUrl = "https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=" + encodeURIComponent(upiUri);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 shadow-2xl">
        <div className="text-xs uppercase tracking-widest text-emerald-400 font-bold mb-2">
          {state.storeName || "Clothing POS"}
        </div>
        {state.active && Number(state.amount) > 0 ? (
          <>
            <h1 className="text-xl font-bold text-gray-200 mb-1">Scan & Pay via UPI</h1>
            {state.invoiceNumber && (
              <div className="text-xs text-gray-400 mb-3">Bill #{state.invoiceNumber}</div>
            )}
            <div className="text-4xl font-extrabold text-emerald-400 my-4">
              ₹{Number(state.amount).toFixed(2)}
            </div>
            <div className="bg-white p-4 rounded-2xl inline-block my-2 shadow-lg">
              <img src={qrImgUrl} alt="UPI QR Code" className="w-64 h-64 mx-auto" />
            </div>
            <div className="mt-4 text-xs text-gray-400">
              UPI ID: <span className="text-gray-200 font-mono">{state.upiId}</span>
            </div>
            <div className="mt-2 text-xs text-amber-400 font-medium">
              Amount is pre-filled automatically
            </div>
          </>
        ) : (
          <div className="py-12">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-5 text-2xl">
              🛍️
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Welcome!</h1>
            <p className="text-sm text-gray-400">
              Your bill QR code will appear here automatically at checkout.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
