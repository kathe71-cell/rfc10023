import React from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { projectSaleConfig } from '../config/projectSale';

export default function ProjectSaleBanner() {
  const location = useLocation();
  const { language } = useLanguage();

  if (!projectSaleConfig.enabled) {
    return null;
  }

  const isEn =
    location.pathname === '/en' ||
    location.pathname.startsWith('/en/') ||
    language === 'en';

  const text = isEn ? projectSaleConfig.en.text : projectSaleConfig.text;
  const linkText = isEn ? projectSaleConfig.en.linkText : projectSaleConfig.linkText;
  const ariaLabel = isEn ? projectSaleConfig.en.ariaLabel : projectSaleConfig.ariaLabel;
  const srNewTab = isEn ? projectSaleConfig.en.srNewTab : projectSaleConfig.srNewTab;

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className="bg-slate-100 border-b border-slate-200 text-slate-700 text-xs leading-tight print:hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center">
        <span>{text}</span>
        <a
          href={projectSaleConfig.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="font-semibold text-slate-900 hover:text-emerald-800 underline underline-offset-2 transition-colors whitespace-nowrap"
        >
          {linkText}
          <span className="sr-only">{srNewTab}</span>
        </a>
      </div>
    </div>
  );
}
