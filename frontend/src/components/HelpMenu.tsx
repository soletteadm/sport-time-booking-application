import { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsCallerAdmin } from '../hooks/useQueries';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { HelpCircle, BookOpen, Shield, Info } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface HelpMenuProps {
  dialogState?: 'booking' | 'admin' | 'about' | null;
  onDialogChange?: (state: 'booking' | 'admin' | 'about' | null) => void;
}

export function HelpMenu({ dialogState, onDialogChange }: HelpMenuProps = {}) {
  const { t } = useLanguage();
  const { data: isAdmin } = useIsCallerAdmin();
  const [internalDialogState, setInternalDialogState] = useState<'booking' | 'admin' | 'about' | null>(null);

  // Use external state if provided, otherwise use internal state
  const openDialog = dialogState !== undefined ? dialogState : internalDialogState;
  const setOpenDialog = onDialogChange || setInternalDialogState;

  // Only render dropdown if no external control
  const showDropdown = dialogState === undefined;

  return (
    <>
      {showDropdown && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <HelpCircle className="h-4 w-4 mr-2" />
              {t('nav.help')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setOpenDialog('booking')}>
              <BookOpen className="h-4 w-4 mr-2" />
              {t('help.howToBook')}
            </DropdownMenuItem>
            {isAdmin && (
              <DropdownMenuItem onClick={() => setOpenDialog('admin')}>
                <Shield className="h-4 w-4 mr-2" />
                {t('help.howToAdmin')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setOpenDialog('about')}>
              <Info className="h-4 w-4 mr-2" />
              {t('help.about')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {/* How to Book Dialog */}
      <Dialog open={openDialog === 'booking'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="text-2xl">{t('help.booking.title')}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] pr-4">
            <div className="space-y-6">
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-primary">{t('help.booking.step1.title')}</h3>
                <p className="text-muted-foreground">{t('help.booking.step1.desc')}</p>
                <div className="rounded-lg overflow-hidden border">
                  <img 
                    src="/assets/generated/calendar-booking-icon.png" 
                    alt="Playing field selection"
                    className="w-full h-48 object-cover"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-primary">{t('help.booking.step2.title')}</h3>
                <p className="text-muted-foreground">{t('help.booking.step2.desc')}</p>
                <div className="rounded-lg overflow-hidden border">
                  <img 
                    src="/assets/generated/calendar-booking-icon.png" 
                    alt="Time slot selection"
                    className="w-full h-48 object-cover"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-primary">{t('help.booking.step3.title')}</h3>
                <p className="text-muted-foreground">{t('help.booking.step3.desc')}</p>
                <div className="rounded-lg overflow-hidden border">
                  <img 
                    src="/assets/generated/sports-equipment-collection.jpg" 
                    alt="Booking details"
                    className="w-full h-48 object-cover"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-primary">{t('help.booking.step4.title')}</h3>
                <p className="text-muted-foreground">{t('help.booking.step4.desc')}</p>
                <div className="rounded-lg overflow-hidden border">
                  <img 
                    src="/assets/generated/payment-success-icon.png" 
                    alt="Payment"
                    className="w-full h-48 object-cover"
                  />
                </div>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* How to Admin Dialog */}
      {isAdmin && (
        <Dialog open={openDialog === 'admin'} onOpenChange={(open) => !open && setOpenDialog(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle className="text-2xl">{t('help.admin.title')}</DialogTitle>
            </DialogHeader>
            <ScrollArea className="h-[60vh] pr-4">
              <div className="space-y-6">
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-primary">{t('help.admin.system.title')}</h3>
                  <p className="text-muted-foreground">{t('help.admin.system.desc')}</p>
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src="/assets/generated/admin-dashboard-icon.png" 
                      alt="System settings"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-primary">{t('help.admin.fields.title')}</h3>
                  <p className="text-muted-foreground">{t('help.admin.fields.desc')}</p>
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src="/assets/generated/sports-facility-hero.jpg" 
                      alt="Playing fields management"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-primary">{t('help.admin.schedule.title')}</h3>
                  <p className="text-muted-foreground">{t('help.admin.schedule.desc')}</p>
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src="/assets/generated/calendar-booking-icon.png" 
                      alt="Schedule management"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-primary">{t('help.admin.users.title')}</h3>
                  <p className="text-muted-foreground">{t('help.admin.users.desc')}</p>
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src="/assets/generated/admin-dashboard-icon.png" 
                      alt="User management"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-primary">{t('help.admin.backup.title')}</h3>
                  <p className="text-muted-foreground">{t('help.admin.backup.desc')}</p>
                  <div className="rounded-lg overflow-hidden border">
                    <img 
                      src="/assets/generated/admin-dashboard-icon.png" 
                      alt="Backup and restore"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      )}

      {/* About Dialog */}
      <Dialog open={openDialog === 'about'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl">{t('help.about.title')}</DialogTitle>
            <DialogDescription className="text-lg pt-2">
              {t('help.about.header')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg overflow-hidden border">
              <img 
                src="/assets/generated/sports-facility-hero.jpg" 
                alt="SportBook La Sella"
                className="w-full h-64 object-cover"
              />
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {t('help.about.description')}
            </p>
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                {t('help.about.contact')}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
