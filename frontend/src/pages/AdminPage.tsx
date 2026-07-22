import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useIsCallerAdmin } from '../hooks/useQueries';
import { SystemSettingsTab } from '../components/admin/SystemSettingsTab';
import { TimeBookingTab } from '../components/admin/TimeBookingTab';
import { BackupRestoreTab } from '../components/admin/BackupRestoreTab';
import { StatisticsTab } from '../components/admin/StatisticsTab';
import { UserManagementTab } from '../components/admin/UserManagementTab';
import { Settings, Calendar, Database, BarChart, Users } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

type AdminSection = 'system' | 'booking' | 'backup' | 'statistics' | 'users';

interface AdminSectionConfig {
  id: AdminSection;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  component: React.ComponentType;
}

export function AdminPage() {
  const { data: isAdmin, isLoading } = useIsCallerAdmin();
  const { t } = useLanguage();
  const [activeSection, setActiveSection] = useState<AdminSection>('system');
  const [isMobile, setIsMobile] = useState(false);

  const adminSections: AdminSectionConfig[] = [
    {
      id: 'system',
      labelKey: 'admin.systemSettings',
      icon: Settings,
      component: SystemSettingsTab,
    },
    {
      id: 'booking',
      labelKey: 'admin.timeBooking',
      icon: Calendar,
      component: TimeBookingTab,
    },
    {
      id: 'users',
      labelKey: 'admin.userManagement',
      icon: Users,
      component: UserManagementTab,
    },
    {
      id: 'backup',
      labelKey: 'admin.backupRestore',
      icon: Database,
      component: BackupRestoreTab,
    },
    {
      id: 'statistics',
      labelKey: 'admin.statistics',
      icon: BarChart,
      component: StatisticsTab,
    },
  ];

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768); // md breakpoint
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  if (isLoading) {
    return (
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">{t('admin.title')}</h1>
        <p className="text-muted-foreground">{t('admin.loading')}</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">{t('admin.accessDenied')}</h1>
        <p className="text-muted-foreground">
          {t('admin.noPermission')}
        </p>
      </div>
    );
  }

  const renderSectionContent = (sectionId: AdminSection) => {
    const section = adminSections.find(s => s.id === sectionId);
    if (!section) return null;
    const Component = section.component;
    return <Component />;
  };

  // Mobile view with accordion
  if (isMobile) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
        
        <Accordion type="single" collapsible className="space-y-2">
          {adminSections.map((section) => {
            const Icon = section.icon;
            return (
              <AccordionItem key={section.id} value={section.id} className="border rounded-lg">
                <AccordionTrigger className="px-4 py-3 hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Icon className="h-5 w-5 text-primary" />
                    <span className="font-medium">{t(section.labelKey)}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  {renderSectionContent(section.id)}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    );
  }

  // Desktop view with tabs
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t('admin.title')}</h1>

      <Tabs value={activeSection} onValueChange={(value) => setActiveSection(value as AdminSection)} className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
          {adminSections.map((section) => {
            const Icon = section.icon;
            const label = t(section.labelKey);
            return (
              <TabsTrigger 
                key={section.id} 
                value={section.id} 
                className="flex items-center gap-2 text-sm"
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline">{label}</span>
                <span className="lg:hidden">{label.split(' ')[0]}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {adminSections.map((section) => (
          <TabsContent key={section.id} value={section.id}>
            {renderSectionContent(section.id)}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
