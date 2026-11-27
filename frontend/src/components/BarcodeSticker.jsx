import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeSticker({ variant, storeName = "Brand Cart" }) {
  const svgRef = useRef(null);
  useEffect(() => {
    if (svgRef.current && variant?.barcode) {
      JsBarcode(svgRef.current, variant.barcode, { format: 'CODE128', width: 1.6, height: 38, displayValue: true, fontSize: 11, margin: 2 });
    }
  }, [variant]);

  return (
    <div className="border border-dashed border-gray-400 p-2 w-48 text-center bg-white text-black inline-block m-1">
      <div className="font-bold text-[10px] uppercase tracking-wider">{storeName}</div>
      <div className="text-xs font-semibold truncate">{variant.product?.name}</div>
      <div className="text-[11px] font-bold">Size: {variant.size} | {variant.color}</div>
      <div className="flex justify-center my-1"><svg ref={svgRef}></svg></div>
      <div className="text-xs font-extrabold">MRP: ₹{variant.mrp} | Offer: ₹{variant.sellingPrice}</div>
    </div>
  );
}
