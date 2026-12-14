import { useEffect, useMemo, useState } from 'react';
import { subscribeToBranches, type Branch } from '@/lib/branches';
import { defaultStats, subscribeToStats, type CompanyStats } from '@/lib/stats';
import { FooterBottomBar } from './footer/FooterBottomBar';
import { FooterBranchesBar } from './footer/FooterBranchesBar';
import { FooterBrandColumn } from './footer/FooterBrandColumn';
import { FooterContactColumn } from './footer/FooterContactColumn';
import { FooterLinkColumn, type FooterNavLink } from './footer/FooterLinkColumn';

const COMPANY_LINKS: FooterNavLink[] = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Our Team', to: '/our-team' },
  { label: 'Our Partners', to: '/partners' },
  { label: 'Testimonials', to: '/testimonials' },
  { label: 'Careers', to: '/careers' },
  { label: 'Contact Us', to: '/contact' },
];

export function Footer() {
  const [stats, setStats] = useState<CompanyStats>(defaultStats);
  const [branches, setBranches] = useState<Branch[]>([]);

  useEffect(() => {
    const unsubStats = subscribeToStats(setStats);
    const unsubBranches = subscribeToBranches(setBranches);
    return () => {
      unsubStats();
      unsubBranches();
    };
  }, []);

  const loanLinks = useMemo<FooterNavLink[]>(() => {
    const featured = (stats.loanProducts || []).filter((p) => p.featured);
    if (featured.length > 0) {
      return featured.slice(0, 7).map((loan) => ({
        label: loan.title,
        to: loan.route || `/loans/${loan.id}`,
      }));
    }
    return [
      { label: 'Home Loan', to: '/loans/home-loan' },
      { label: 'Personal Loan', to: '/loans/personal-loan' },
      { label: 'Business Loan', to: '/loans/business-loan' },
      { label: 'Loan Against Property', to: '/loans/lap' },
      { label: 'Education Loan', to: '/loans/education-loan' },
      { label: 'Auto Loan', to: '/loans/auto-loan' },
    ];
  }, [stats.loanProducts]);

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      {/* Subtle Top Brand Hairline */}
      <div className="h-1 w-full bg-gradient-to-r from-primary via-secondary to-primary" />

      {/* Top Branches Showcase */}
      <FooterBranchesBar branches={branches} addresses={stats.addresses} />

      {/* Main Aligned Footer Grid */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <FooterBrandColumn stats={stats} />
          </div>

          <div className="lg:col-span-2">
            <FooterLinkColumn title="Company" links={COMPANY_LINKS} />
          </div>

          <div className="lg:col-span-3">
            <FooterLinkColumn
              title="Loan Products"
              links={loanLinks}
              footerLink={{ label: 'Explore All Loans', to: '/loans' }}
            />
          </div>

          <div className="lg:col-span-3">
            <FooterContactColumn />
          </div>
        </div>
      </div>

      {/* Bottom Legal & Quick Links Bar */}
      <FooterBottomBar />
    </footer>
  );
}
