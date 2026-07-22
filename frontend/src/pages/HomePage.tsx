import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, CreditCard, Settings, Users } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';

export function HomePage() {
  const { identity } = useInternetIdentity();
  const { t } = useLanguage();
  const isAuthenticated = !!identity;

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="text-center space-y-6">
        <div className="relative h-64 md:h-80 rounded-lg overflow-hidden">
          <img 
            src="/assets/generated/sports-facility-hero.jpg" 
            alt={t('home.hero.imageAlt')}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <div className="text-white space-y-4">
              <h1 className="text-4xl md:text-6xl font-bold">{t('home.hero.title')}</h1>
              <p className="text-xl md:text-2xl">{t('home.hero.subtitle')}</p>
            </div>
          </div>
        </div>
        
        <div className="space-y-4">
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t('home.hero.description')}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg">
              <Link to="/book-time">
                <Calendar className="mr-2 h-4 w-4" />
                {t('home.hero.bookNow')}
              </Link>
            </Button>
            {!isAuthenticated && (
              <Button variant="outline" size="lg" asChild>
                <Link to="/book-time">
                  {t('home.hero.learnMore')}
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="space-y-8">
        <h2 className="text-3xl font-bold text-center">{t('home.features.title')}</h2>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="text-center">
              <Calendar className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>{t('home.features.easyBooking.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                {t('home.features.easyBooking.description')}
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <CreditCard className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>{t('home.features.securePayments.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                {t('home.features.securePayments.description')}
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <Users className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>{t('home.features.userManagement.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                {t('home.features.userManagement.description')}
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <Settings className="h-12 w-12 mx-auto text-primary" />
              <CardTitle>{t('home.features.adminTools.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                {t('home.features.adminTools.description')}
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Sports Section */}
      <section className="space-y-8">
        <h2 className="text-3xl font-bold text-center">{t('home.sports.title')}</h2>
        
        <div className="relative h-48 md:h-64 rounded-lg overflow-hidden">
          <img 
            src="/assets/generated/sports-equipment-collection.jpg" 
            alt={t('home.sports.imageAlt')}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <div className="text-white text-center space-y-2">
              <h3 className="text-2xl md:text-3xl font-bold">{t('home.sports.heading')}</h3>
              <p className="text-lg">{t('home.sports.list')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      {!isAuthenticated && (
        <section className="text-center space-y-6 bg-muted/50 rounded-lg p-8">
          <h2 className="text-3xl font-bold">{t('home.cta.title')}</h2>
          <p className="text-lg text-muted-foreground">
            {t('home.cta.description')}
          </p>
          <Button size="lg" asChild>
            <Link to="/book-time">
              {t('home.cta.button')}
            </Link>
          </Button>
        </section>
      )}
    </div>
  );
}
