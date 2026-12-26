import React from 'react';
import Link from 'next/link';
import { MapPin, Mail, Phone, Truck, RotateCcw } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-neutral-950 text-neutral-400 border-t border-amber-500/20 pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 pb-8 border-b border-neutral-900 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="flex items-start gap-3"><Truck className="w-5 h-5 text-amber-400 shrink-0" /><p className="text-sm">Shipping fee ₹80. Estimated delivery: 2 days to 1 week.</p></div>
        <div className="flex items-start gap-3"><RotateCcw className="w-5 h-5 text-amber-400 shrink-0" /><p className="text-sm">Damaged or incorrect item reports must be made within 5 days with an unboxing video. See our refund policy.</p></div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-3"><Link href="/" className="text-2xl font-bold tracking-widest text-amber-300">AL-JO</Link><p className="text-sm">AL-JO Fashion online store, Rameswaram, Tamil Nadu.</p></div>
        <div><h2 className="text-sm font-semibold text-neutral-200 mb-3">Information</h2><ul className="space-y-2 text-sm">
          <li><Link href="/about">About</Link></li><li><Link href="/shop">Shop and prices</Link></li><li><Link href="/contact">Contact</Link></li>
          <li><Link href="/shipping">Shipping</Link></li><li><Link href="/refund-policy">Refund policy</Link></li>
          <li><Link href="/terms-and-conditions">Terms and conditions</Link></li><li><Link href="/privacy-policy">Privacy policy</Link></li>
        </ul></div>
        <div><h2 className="text-sm font-semibold text-neutral-200 mb-3">Contact</h2><ul className="space-y-3 text-sm">
          <li className="flex gap-2"><MapPin className="w-4 h-4 shrink-0" />Pallivasal Street, Rameswaram, Ramanathapuram District, Tamil Nadu 623526</li>
          <li className="flex gap-2"><Phone className="w-4 h-4 shrink-0" /><a href="tel:+917639875811">+91 76398 75811</a></li>
          <li className="flex gap-2"><Mail className="w-4 h-4 shrink-0" /><a href="mailto:hifuldul3@gmail.com">hifuldul3@gmail.com</a></li>
        </ul></div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-5 border-t border-neutral-900 text-xs">© {new Date().getFullYear()} AL-JO Fashion</div>
    </footer>
  );
}
