import React from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';

export default function ContactPage() {
  return <div className="max-w-3xl mx-auto px-4 py-16 space-y-8">
    <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-widest text-amber-400">CUSTOMER SUPPORT</p><h1 className="text-4xl font-serif font-bold text-neutral-100">Contact AL-JO Fashion</h1><p className="text-neutral-300">For product, order, delivery, or refund questions, contact us directly.</p></div>
    <div className="p-6 rounded-2xl border border-neutral-800 space-y-5 text-neutral-200">
      <p className="flex gap-3"><MapPin className="w-5 h-5 text-amber-400 shrink-0" />Pallivasal Street, Rameswaram, Ramanathapuram District, Tamil Nadu 623526</p>
      <p className="flex gap-3"><Phone className="w-5 h-5 text-amber-400 shrink-0" /><a href="tel:+917639875811">+91 76398 75811</a></p>
      <p className="flex gap-3"><Mail className="w-5 h-5 text-amber-400 shrink-0" /><a href="mailto:hifuldul3@gmail.com">hifuldul3@gmail.com</a></p>
    </div>
  </div>;
}
