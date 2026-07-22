import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { CreditCard, Mail, Settings, Edit, Save, X } from 'lucide-react';
import { 
  useIsStripeConfigured, 
  useSetStripeConfiguration, 
  useGetBrevoSettings,
  useSetBrevoSettings
} from '../../hooks/useQueries';
import { toast } from 'sonner';
import type { StripeConfiguration, BrevoSettings } from '../../backend';
import { useLanguage } from '../../contexts/LanguageContext';

export function SystemSettingsTab() {
  const { t } = useLanguage();
  const { data: isStripeConfigured, refetch: refetchStripeConfig } = useIsStripeConfigured();
  const { data: brevoSettings, refetch: refetchBrevoSettings } = useGetBrevoSettings();
  const setStripeConfig = useSetStripeConfiguration();
  const setBrevoSettings = useSetBrevoSettings();

  const [stripeKey, setStripeKey] = useState('');
  const [allowedCountries, setAllowedCountries] = useState('US,CA,GB');
  const [isEditingStripe, setIsEditingStripe] = useState(false);

  // Brevo settings state
  const [brevoApiEndpoint, setBrevoApiEndpoint] = useState('');
  const [brevoHostname, setBrevoHostname] = useState('');
  const [brevoApiKeyHeader, setBrevoApiKeyHeader] = useState('');
  const [brevoApiKeyValue, setBrevoApiKeyValue] = useState('');
  const [brevoTemplateId, setBrevoTemplateId] = useState('');
  const [brevoEnableSmsBookingCreation, setBrevoEnableSmsBookingCreation] = useState(false);
  const [brevoEnableEmailBookingCreation, setBrevoEnableEmailBookingCreation] = useState(false);
  const [brevoEnableEmailBookingChanged, setBrevoEnableEmailBookingChanged] = useState(false);
  const [brevoEnableSmsBookingChanged, setBrevoEnableSmsBookingChanged] = useState(false);
  const [brevoBookingEmail, setBrevoBookingEmail] = useState('');
  const [brevoWhatsappNotificationsEnabled, setBrevoWhatsappNotificationsEnabled] = useState(false);
  const [brevoWhatsappPhoneNumber, setBrevoWhatsappPhoneNumber] = useState('');
  const [isEditingBrevo, setIsEditingBrevo] = useState(false);

  // Initialize editing mode based on Stripe configuration status
  useEffect(() => {
    if (isStripeConfigured === false) {
      setIsEditingStripe(true);
    }
  }, [isStripeConfigured]);

  // Initialize Brevo settings when data is loaded
  useEffect(() => {
    if (brevoSettings) {
      setBrevoApiEndpoint(brevoSettings.api_endpoint);
      setBrevoHostname(brevoSettings.hostname);
      setBrevoApiKeyHeader(brevoSettings.api_key_header);
      setBrevoApiKeyValue(brevoSettings.api_key_value);
      setBrevoTemplateId(brevoSettings.template_id);
      setBrevoEnableSmsBookingCreation(brevoSettings.enable_sms_booking_creation);
      setBrevoEnableEmailBookingCreation(brevoSettings.enable_email_booking_creation);
      setBrevoEnableEmailBookingChanged(brevoSettings.enable_email_booking_changed);
      setBrevoEnableSmsBookingChanged(brevoSettings.enable_sms_booking_changed);
      setBrevoBookingEmail(brevoSettings.booking_email || '');
      setBrevoWhatsappNotificationsEnabled(brevoSettings.enable_whatsapp_notifications || false);
      setBrevoWhatsappPhoneNumber(brevoSettings.whatsapp_phone_number || '');
    } else {
      // Set editing mode if no settings exist
      setIsEditingBrevo(true);
    }
  }, [brevoSettings]);

  const handleStripeSetup = async () => {
    if (!stripeKey.trim()) {
      toast.error(t('admin.enterStripeKey'));
      return;
    }

    const config: StripeConfiguration = {
      secretKey: stripeKey.trim(),
      allowedCountries: allowedCountries.split(',').map(c => c.trim()).filter(c => c.length > 0),
    };

    try {
      await setStripeConfig.mutateAsync(config);
      toast.success(t('admin.stripeConfigSaved'));
      refetchStripeConfig();
      setStripeKey('');
      setIsEditingStripe(false);
    } catch (error) {
      toast.error(t('admin.stripeConfigError'));
    }
  };

  const handleCancelStripeEdit = () => {
    setStripeKey('');
    setAllowedCountries('US,CA,GB');
    setIsEditingStripe(false);
  };

  const handleBrevoSetup = async () => {
    if (!brevoApiEndpoint.trim() || !brevoHostname.trim() || !brevoApiKeyHeader.trim() || !brevoApiKeyValue.trim() || !brevoTemplateId.trim()) {
      toast.error(t('admin.fillAllFields'));
      return;
    }

    const settings: BrevoSettings = {
      api_endpoint: brevoApiEndpoint.trim(),
      hostname: brevoHostname.trim(),
      api_key_header: brevoApiKeyHeader.trim(),
      api_key_value: brevoApiKeyValue.trim(),
      template_id: brevoTemplateId.trim(),
      enable_sms_booking_creation: brevoEnableSmsBookingCreation,
      enable_email_booking_creation: brevoEnableEmailBookingCreation,
      enable_email_booking_changed: brevoEnableEmailBookingChanged,
      enable_sms_booking_changed: brevoEnableSmsBookingChanged,
      booking_email: brevoBookingEmail.trim() || undefined,
      enable_whatsapp_notifications: brevoWhatsappNotificationsEnabled || undefined,
      whatsapp_phone_number: brevoWhatsappNotificationsEnabled && brevoWhatsappPhoneNumber.trim() ? brevoWhatsappPhoneNumber.trim() : undefined,
    };

    try {
      await setBrevoSettings.mutateAsync(settings);
      toast.success(t('admin.brevoSettingsSaved'));
      refetchBrevoSettings();
      setIsEditingBrevo(false);
    } catch (error) {
      toast.error(t('admin.brevoSettingsError'));
    }
  };

  const handleCancelBrevoEdit = () => {
    if (brevoSettings) {
      setBrevoApiEndpoint(brevoSettings.api_endpoint);
      setBrevoHostname(brevoSettings.hostname);
      setBrevoApiKeyHeader(brevoSettings.api_key_header);
      setBrevoApiKeyValue(brevoSettings.api_key_value);
      setBrevoTemplateId(brevoSettings.template_id);
      setBrevoEnableSmsBookingCreation(brevoSettings.enable_sms_booking_creation);
      setBrevoEnableEmailBookingCreation(brevoSettings.enable_email_booking_creation);
      setBrevoEnableEmailBookingChanged(brevoSettings.enable_email_booking_changed);
      setBrevoEnableSmsBookingChanged(brevoSettings.enable_sms_booking_changed);
      setBrevoBookingEmail(brevoSettings.booking_email || '');
      setBrevoWhatsappNotificationsEnabled(brevoSettings.enable_whatsapp_notifications || false);
      setBrevoWhatsappPhoneNumber(brevoSettings.whatsapp_phone_number || '');
    } else {
      setBrevoApiEndpoint('');
      setBrevoHostname('');
      setBrevoApiKeyHeader('');
      setBrevoApiKeyValue('');
      setBrevoTemplateId('');
      setBrevoEnableSmsBookingCreation(false);
      setBrevoEnableEmailBookingCreation(false);
      setBrevoEnableEmailBookingChanged(false);
      setBrevoEnableSmsBookingChanged(false);
      setBrevoBookingEmail('');
      setBrevoWhatsappNotificationsEnabled(false);
      setBrevoWhatsappPhoneNumber('');
    }
    setIsEditingBrevo(false);
  };

  return (
    <div className="space-y-6">
      {/* Stripe Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            {t('admin.paymentConfiguration')}
          </CardTitle>
          <CardDescription>
            {t('admin.configureStripe')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isStripeConfigured && !isEditingStripe ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="default">{t('admin.stripeConfigured')}</Badge>
                  <p className="text-sm text-muted-foreground">
                    {t('admin.paymentProcessingActive')}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingStripe(true)}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  {t('admin.editSettings')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <Label htmlFor="stripeKey">{t('admin.stripeSecretKey')}</Label>
                <Input
                  id="stripeKey"
                  type="password"
                  value={stripeKey}
                  onChange={(e) => setStripeKey(e.target.value)}
                  placeholder={t('admin.stripeKeyPlaceholder')}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('admin.stripeKeyHelp')}
                </p>
              </div>
              <div>
                <Label htmlFor="countries">{t('admin.allowedCountries')}</Label>
                <Input
                  id="countries"
                  value={allowedCountries}
                  onChange={(e) => setAllowedCountries(e.target.value)}
                  placeholder={t('admin.countriesPlaceholder')}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('admin.countriesHelp')}
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  onClick={handleStripeSetup}
                  disabled={setStripeConfig.isPending}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {setStripeConfig.isPending ? t('common.loading') : isStripeConfigured ? t('admin.updateConfiguration') : t('admin.configureStripeButton')}
                </Button>
                {isStripeConfigured && (
                  <Button
                    variant="outline"
                    onClick={handleCancelStripeEdit}
                    disabled={setStripeConfig.isPending}
                  >
                    <X className="h-4 w-4 mr-2" />
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Brevo Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            {t('admin.brevoSettings')}
          </CardTitle>
          <CardDescription>
            {t('admin.configureBrevo')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {brevoSettings && !isEditingBrevo ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="default">{t('admin.brevoConfigured')}</Badge>
                  <p className="text-sm text-muted-foreground">
                    {t('admin.notificationsConfigured')}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingBrevo(true)}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  {t('admin.editSettings')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="brevoApiEndpoint">{t('admin.apiEndpoint')}</Label>
                  <Input
                    id="brevoApiEndpoint"
                    value={brevoApiEndpoint}
                    onChange={(e) => setBrevoApiEndpoint(e.target.value)}
                    placeholder="https://api.brevo.com/v3"
                  />
                </div>
                <div>
                  <Label htmlFor="brevoHostname">{t('admin.hostname')}</Label>
                  <Input
                    id="brevoHostname"
                    value={brevoHostname}
                    onChange={(e) => setBrevoHostname(e.target.value)}
                    placeholder="api.brevo.com"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="brevoApiKeyHeader">{t('admin.apiKeyHeader')}</Label>
                  <Input
                    id="brevoApiKeyHeader"
                    value={brevoApiKeyHeader}
                    onChange={(e) => setBrevoApiKeyHeader(e.target.value)}
                    placeholder="api-key"
                  />
                </div>
                <div>
                  <Label htmlFor="brevoApiKeyValue">{t('admin.apiKeyValue')}</Label>
                  <Input
                    id="brevoApiKeyValue"
                    type="password"
                    value={brevoApiKeyValue}
                    onChange={(e) => setBrevoApiKeyValue(e.target.value)}
                    placeholder={t('admin.apiKeyValue')}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="brevoTemplateId">{t('admin.templateId')}</Label>
                <Input
                  id="brevoTemplateId"
                  value={brevoTemplateId}
                  onChange={(e) => setBrevoTemplateId(e.target.value)}
                  placeholder="1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('admin.templateIdHelp')}
                </p>
              </div>

              <div>
                <Label htmlFor="brevoBookingEmail">{t('admin.bookingEmail')}</Label>
                <Input
                  id="brevoBookingEmail"
                  type="email"
                  value={brevoBookingEmail}
                  onChange={(e) => setBrevoBookingEmail(e.target.value)}
                  placeholder="bookings@example.com"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('admin.bookingEmailHelp')}
                </p>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">{t('admin.notificationSettings')}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={brevoEnableEmailBookingCreation}
                      onCheckedChange={setBrevoEnableEmailBookingCreation}
                    />
                    <Label>{t('admin.enableEmailBookingCreation')}</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={brevoEnableSmsBookingCreation}
                      onCheckedChange={setBrevoEnableSmsBookingCreation}
                    />
                    <Label>{t('admin.enableSmsBookingCreation')}</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={brevoEnableEmailBookingChanged}
                      onCheckedChange={setBrevoEnableEmailBookingChanged}
                    />
                    <Label>{t('admin.enableEmailBookingChanged')}</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={brevoEnableSmsBookingChanged}
                      onCheckedChange={setBrevoEnableSmsBookingChanged}
                    />
                    <Label>{t('admin.enableSmsBookingChanged')}</Label>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={brevoWhatsappNotificationsEnabled}
                    onCheckedChange={setBrevoWhatsappNotificationsEnabled}
                  />
                  <Label>{t('admin.whatsappNotifications')}</Label>
                </div>

                {brevoWhatsappNotificationsEnabled && (
                  <div>
                    <Label htmlFor="brevoWhatsappPhoneNumber">{t('admin.whatsappPhone')}</Label>
                    <Input
                      id="brevoWhatsappPhoneNumber"
                      type="tel"
                      value={brevoWhatsappPhoneNumber}
                      onChange={(e) => setBrevoWhatsappPhoneNumber(e.target.value)}
                      placeholder="+1234567890"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('admin.whatsappPhoneHelp')}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={handleBrevoSetup}
                  disabled={setBrevoSettings.isPending}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {setBrevoSettings.isPending ? t('common.loading') : brevoSettings ? t('admin.updateConfiguration') : t('admin.saveSettings')}
                </Button>
                {brevoSettings && (
                  <Button
                    variant="outline"
                    onClick={handleCancelBrevoEdit}
                    disabled={setBrevoSettings.isPending}
                  >
                    <X className="h-4 w-4 mr-2" />
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

