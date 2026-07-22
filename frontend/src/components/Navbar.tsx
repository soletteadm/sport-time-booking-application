import { Link, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Menu, AlertTriangle, Globe, BookOpen, Shield, Info } from 'lucide-react';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useGetCallerUserProfile, useIsCallerAdmin } from '../hooks/useQueries';
import { useLanguage } from '../contexts/LanguageContext';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HelpMenu } from './HelpMenu';
import { Separator } from '@/components/ui/separator';

export function Navbar() {
  const { login, clear, loginStatus, identity } = useInternetIdentity();
  const { data: userProfile, isLoading: profileLoading } = useGetCallerUserProfile();
  const { data: isAdmin } = useIsCallerAdmin();
  const { language, setLanguage, t } = useLanguage();
  const queryClient = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpDialogOpen, setHelpDialogOpen] = useState<'booking' | 'admin' | 'about' | null>(null);
  const navigate = useNavigate();

  const isAuthenticated = !!identity;
  const disabled = loginStatus === 'logging-in';
  const loginText = loginStatus === 'logging-in' ? t('nav.loggingIn') : isAuthenticated ? t('nav.logout') : t('nav.login');

  // Check if contact info is missing - only show when we have a profile and info is incomplete
  const isContactInfoMissing = isAuthenticated && userProfile && (!userProfile.email || !userProfile.mobile_phone);
  // Show warning when authenticated and either loading profile or info is missing
  const showWarning = isAuthenticated && (profileLoading || isContactInfoMissing);

  // Check if user is inactive
  const isInactive = userProfile && !userProfile.active;

  const handleAuth = async () => {
    if (isAuthenticated) {
      await clear();
      queryClient.clear();
    } else {
      try {
        await login();
      } catch (error: any) {
        if (error.message === 'User is already authenticated') {
          await clear();
          setTimeout(() => login(), 300);
        }
      }
    }
  };

  const handleWarningClick = () => {
    navigate({ to: '/my-pages' });
  };

  const handleHelpItemClick = (type: 'booking' | 'admin' | 'about') => {
    setHelpDialogOpen(type);
    setMobileMenuOpen(false);
  };

  const languages = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Español' },
    { code: 'fr', name: 'Français' },
    { code: 'de', name: 'Deutsch' },
    { code: 'nl', name: 'Nederlands' },
  ];

  const NavLinks = () => (
    <>
      <Link 
        to="/" 
        className="text-foreground hover:text-primary transition-colors"
        onClick={() => setMobileMenuOpen(false)}
      >
        {t('nav.home')}
      </Link>
      {/* Hide Book Time link for inactive users */}
      {(!isAuthenticated || !isInactive) && (
        <Link 
          to="/book-time" 
          className="text-foreground hover:text-primary transition-colors"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.bookTime')}
        </Link>
      )}
      {isAuthenticated && (
        <Link 
          to="/my-pages" 
          className="text-foreground hover:text-primary transition-colors"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.myPages')}
        </Link>
      )}
      {isAuthenticated && isAdmin && (
        <Link 
          to="/admin" 
          className="text-foreground hover:text-primary transition-colors"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.admin')}
        </Link>
      )}
    </>
  );

  const MobileNavLinks = () => (
    <>
      <Link 
        to="/" 
        className="block text-foreground hover:text-primary transition-colors py-4 px-2 text-lg font-medium border-b border-border/50 hover:bg-muted/50 rounded-md"
        onClick={() => setMobileMenuOpen(false)}
      >
        {t('nav.home')}
      </Link>
      {/* Hide Book Time link for inactive users */}
      {(!isAuthenticated || !isInactive) && (
        <Link 
          to="/book-time" 
          className="block text-foreground hover:text-primary transition-colors py-4 px-2 text-lg font-medium border-b border-border/50 hover:bg-muted/50 rounded-md"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.bookTime')}
        </Link>
      )}
      {isAuthenticated && (
        <Link 
          to="/my-pages" 
          className="block text-foreground hover:text-primary transition-colors py-4 px-2 text-lg font-medium border-b border-border/50 hover:bg-muted/50 rounded-md"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.myPages')}
        </Link>
      )}
      {isAuthenticated && isAdmin && (
        <Link 
          to="/admin" 
          className="block text-foreground hover:text-primary transition-colors py-4 px-2 text-lg font-medium border-b border-border/50 hover:bg-muted/50 rounded-md"
          onClick={() => setMobileMenuOpen(false)}
        >
          {t('nav.admin')}
        </Link>
      )}
      
      {/* Help Menu Items in Mobile */}
      <Separator className="my-2" />
      <div className="py-2">
        <div className="text-sm font-semibold text-muted-foreground px-2 mb-2">
          {t('nav.help')}
        </div>
        <button
          onClick={() => handleHelpItemClick('booking')}
          className="w-full flex items-center text-foreground hover:text-primary transition-colors py-3 px-2 text-base font-medium hover:bg-muted/50 rounded-md"
        >
          <BookOpen className="h-4 w-4 mr-3" />
          {t('help.howToBook')}
        </button>
        {isAdmin && (
          <button
            onClick={() => handleHelpItemClick('admin')}
            className="w-full flex items-center text-foreground hover:text-primary transition-colors py-3 px-2 text-base font-medium hover:bg-muted/50 rounded-md"
          >
            <Shield className="h-4 w-4 mr-3" />
            {t('help.howToAdmin')}
          </button>
        )}
        <button
          onClick={() => handleHelpItemClick('about')}
          className="w-full flex items-center text-foreground hover:text-primary transition-colors py-3 px-2 text-base font-medium hover:bg-muted/50 rounded-md"
        >
          <Info className="h-4 w-4 mr-3" />
          {t('help.about')}
        </button>
      </div>
    </>
  );

  return (
    <>
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-8">
              <Link to="/" className="text-xl font-bold text-primary">
                SportBook
              </Link>
              
              {/* Desktop Navigation */}
              <div className="hidden md:flex items-center space-x-6">
                <NavLinks />
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* User Info with Warning Icon */}
              {isAuthenticated && userProfile && (
                <div className="hidden sm:flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {t('nav.welcome')}, {userProfile.name}
                  </span>
                  {showWarning && (
                    <button
                      onClick={handleWarningClick}
                      className="text-yellow-600 hover:text-yellow-700 transition-colors"
                      title="Contact information missing"
                    >
                      <AlertTriangle className="h-5 w-5" />
                    </button>
                  )}
                </div>
              )}

              {/* Language Selector */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <Globe className="h-4 w-4 mr-2" />
                    {language.toUpperCase()}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {languages.map((lang) => (
                    <DropdownMenuItem
                      key={lang.code}
                      onClick={() => setLanguage(lang.code as any)}
                      className={language === lang.code ? 'bg-accent' : ''}
                    >
                      {lang.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Login/Logout Button */}
              <Button
                onClick={handleAuth}
                disabled={disabled}
                variant={isAuthenticated ? "outline" : "default"}
                size="sm"
              >
                {loginText}
              </Button>

              {/* Mobile Menu */}
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="md:hidden">
                    <Menu className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[300px]">
                  <div className="flex flex-col space-y-2 mt-8 px-2">
                    <MobileNavLinks />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </nav>

      {/* Help Dialogs - controlled by state */}
      <HelpMenu dialogState={helpDialogOpen} onDialogChange={setHelpDialogOpen} />
    </>
  );
}
