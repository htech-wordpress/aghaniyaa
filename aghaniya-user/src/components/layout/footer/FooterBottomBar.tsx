import { Link } from 'react-router-dom';

export function FooterBottomBar() {
  const year = new Date().getFullYear();

  return (
    <div className="border-t border-slate-800/80 bg-slate-950">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400">
        <p>
          &copy; {year} <span className="font-medium text-slate-200">Aghaniya Enterprises LLP</span>. All rights reserved.
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link to="/about" className="hover:text-white transition-colors">
            About Us
          </Link>
          <Link to="/loans" className="hover:text-white transition-colors">
            Loans
          </Link>
          <Link to="/partners" className="hover:text-white transition-colors">
            Partners
          </Link>
          <Link to="/careers" className="hover:text-white transition-colors">
            Careers
          </Link>
          <Link to="/contact" className="hover:text-white transition-colors">
            Contact Us
          </Link>
          <Link to="/privacy-policy" className="hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-white transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
