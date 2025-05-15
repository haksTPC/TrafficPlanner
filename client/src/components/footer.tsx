import { Logo } from "./logo";
import { PhoneCall, Mail, MapPin } from "lucide-react";
import { Link } from "wouter";

export function Footer() {
  return (
    <footer className="bg-secondary text-white py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center mb-4">
              <Logo />
            </div>
            <p className="text-gray-300 text-sm">
              Professional traffic management solutions for construction, events, and roadworks across Australia.
            </p>
          </div>
          <div>
            <h3 className="font-heading font-semibold text-lg mb-4">Quick Links</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="#" className="text-gray-300 hover:text-primary">
                  Services
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-300 hover:text-primary">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-300 hover:text-primary">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="#" className="text-gray-300 hover:text-primary">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-heading font-semibold text-lg mb-4">Contact Us</h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start">
                <PhoneCall className="mt-1 mr-2 text-primary h-4 w-4" />
                <span>1300 TRAFFIC (872 3342)</span>
              </li>
              <li className="flex items-start">
                <Mail className="mt-1 mr-2 text-primary h-4 w-4" />
                <span>info@trafficplansco.com.au</span>
              </li>
              <li className="flex items-start">
                <MapPin className="mt-1 mr-2 text-primary h-4 w-4" />
                <span>123 Main Street, Sydney NSW 2000</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-700 mt-8 pt-6 text-center text-sm text-gray-400">
          <p>&copy; {new Date().getFullYear()} The Traffic Plans Company. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
