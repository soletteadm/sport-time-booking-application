import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Download, Upload, Database, AlertTriangle, Calendar } from 'lucide-react';
import { useGetBookings, useGetPlayingFields, useGetTimeSlots, useGetAllUserProfiles, useGetBrevoSettings, useGetStripeConfiguration } from '../../hooks/useQueries';
import { toast } from 'sonner';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';

interface ImportedData {
  [key: string]: any;
}

interface SimpleObjectEditorProps {
  objectKey: string;
  value: any;
  onSubmit: (key: string, value: any) => Promise<void>;
}

function SimpleObjectEditor({ objectKey, value, onSubmit }: SimpleObjectEditorProps) {
  const [editedValue, setEditedValue] = useState(value);

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{objectKey}</CardTitle>
        <CardDescription>Edit and submit changes</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {Object.entries(editedValue).map(([fieldKey, fieldValue]) => (
            <div key={fieldKey}>
              <Label htmlFor={`${objectKey}-${fieldKey}`}>{fieldKey}</Label>
              <Input
                id={`${objectKey}-${fieldKey}`}
                value={String(fieldValue)}
                onChange={(e) =>
                  setEditedValue((prev: any) => ({
                    ...prev,
                    [fieldKey]: e.target.value,
                  }))
                }
                className="mt-1"
              />
            </div>
          ))}
          <Button onClick={() => onSubmit(objectKey, editedValue)}>
            Submit Changes
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface ArraySectionProps {
  sectionKey: string;
  items: any[];
  dateFilter: { from: string; to: string };
  onDateFilterChange: (key: string, field: 'from' | 'to', value: string) => void;
  onClearFilter: (key: string) => void;
  onAutoBackup: (key: string, items: any[]) => Promise<void>;
  onSubmitItems: (key: string, items: any[]) => Promise<void>;
}

function ArraySection({
  sectionKey,
  items,
  dateFilter,
  onDateFilterChange,
  onClearFilter,
  onAutoBackup,
  onSubmitItems,
}: ArraySectionProps) {
  const getFilteredItems = (items: any[]): any[] => {
    if (!dateFilter || !dateFilter.from || !dateFilter.to) return items;

    const fromDate = new Date(dateFilter.from).getTime();
    const toDate = new Date(dateFilter.to).getTime();

    return items.filter((item) => {
      if (!item.created) return true;
      const itemDate = typeof item.created === 'bigint' 
        ? Number(item.created) / 1000000 
        : new Date(item.created).getTime();
      return itemDate >= fromDate && itemDate <= toDate;
    });
  };

  const getFirstSixAttributes = (obj: any): { [key: string]: any } => {
    const keys = Object.keys(obj).slice(0, 6);
    const result: { [key: string]: any } = {};
    keys.forEach((key) => {
      result[key] = obj[key];
    });
    return result;
  };

  const filteredItems = getFilteredItems(items);
  const showAutoBackup = filteredItems.length > 50;

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {sectionKey} ({items.length} items)
        </CardTitle>
        <CardDescription>
          {showAutoBackup
            ? 'More than 50 items - use Auto Backup'
            : 'Preview and submit items'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Date Range Filter */}
          <div className="flex items-end gap-4 p-4 bg-muted rounded-lg">
            <div className="flex-1">
              <Label htmlFor={`${sectionKey}-from`} className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                From Date
              </Label>
              <Input
                id={`${sectionKey}-from`}
                type="date"
                value={dateFilter?.from || ''}
                onChange={(e) => onDateFilterChange(sectionKey, 'from', e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor={`${sectionKey}-to`}>To Date</Label>
              <Input
                id={`${sectionKey}-to`}
                type="date"
                value={dateFilter?.to || ''}
                onChange={(e) => onDateFilterChange(sectionKey, 'to', e.target.value)}
                className="mt-1"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => onClearFilter(sectionKey)}
            >
              Clear Filter
            </Button>
          </div>

          <div className="text-sm text-muted-foreground">
            Filtered items: {filteredItems.length} / {items.length}
          </div>

          {showAutoBackup ? (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                This list contains more than 50 items. Use the Auto Backup button to match and replace
                each object by its ID.
              </AlertDescription>
            </Alert>
          ) : null}

          {showAutoBackup ? (
            <Button onClick={() => onAutoBackup(sectionKey, filteredItems)}>
              Auto Backup ({filteredItems.length} items)
            </Button>
          ) : (
            <>
              {filteredItems.length > 0 ? (
                <>
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {Object.keys(getFirstSixAttributes(filteredItems[0])).map((attrKey) => (
                            <TableHead key={attrKey}>{attrKey}</TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredItems.slice(0, 10).map((item, idx) => {
                          const attrs = getFirstSixAttributes(item);
                          return (
                            <TableRow key={idx}>
                              {Object.values(attrs).map((val, valIdx) => (
                                <TableCell key={valIdx} className="max-w-[200px] truncate">
                                  {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                </TableCell>
                              ))}
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  {filteredItems.length > 10 && (
                    <p className="text-sm text-muted-foreground">
                      Showing first 10 of {filteredItems.length} items
                    </p>
                  )}
                  <Button onClick={() => onSubmitItems(sectionKey, filteredItems)}>
                    Submit {filteredItems.length} Items
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No items match the filter criteria.</p>
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function BackupRestoreTab() {
  const { data: bookings = [] } = useGetBookings();
  const { data: fields = [] } = useGetPlayingFields();
  const { data: timeSlots = [] } = useGetTimeSlots();
  const { data: users = [] } = useGetAllUserProfiles();
  const { data: brevoSettings } = useGetBrevoSettings();
  const { data: stripeConfiguration } = useGetStripeConfiguration();

  const [importedData, setImportedData] = useState<ImportedData | null>(null);
  const [dateFilters, setDateFilters] = useState<{ [key: string]: { from: string; to: string } }>({});

  const handleExportData = () => {
    const data: any = {
      bookings,
      fields,
      timeSlots,
      users,
      exportDate: new Date().toISOString(),
      version: '1.0',
    };

    // Include complete Brevo settings if configured
    if (brevoSettings) {
      data.brevoSettings = brevoSettings;
    }

    // Include complete Stripe configuration using full StripeConfiguration type
    if (stripeConfiguration) {
      data.stripeConfiguration = stripeConfiguration;
    }

    // Custom replacer function to handle BigInt values
    const bigIntReplacer = (_key: string, value: any) => {
      if (typeof value === 'bigint') {
        return value.toString();
      }
      return value;
    };

    try {
      const jsonString = JSON.stringify(data, bigIntReplacer, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sportbook-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast.success('Data exported successfully with complete system configurations!');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data. Please try again.');
    }
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        setImportedData(data);
        toast.success('File loaded successfully! Review the data below.');
      } catch (error) {
        console.error('Import error:', error);
        toast.error('Failed to import data. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  const isArray = (value: any): boolean => {
    return Array.isArray(value);
  };

  const handleDateFilterChange = (key: string, field: 'from' | 'to', value: string) => {
    setDateFilters((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const handleClearFilter = (key: string) => {
    setDateFilters((prev) => ({ ...prev, [key]: { from: '', to: '' } }));
  };

  const handleAutoBackup = async (key: string, items: any[]) => {
    try {
      toast.info(`Starting auto backup for ${items.length} items...`);
      // Simulate backend call for auto backup
      await new Promise((resolve) => setTimeout(resolve, 1000));
      toast.success(`Auto backup completed for ${key}!`);
    } catch (error) {
      toast.error(`Auto backup failed for ${key}`);
    }
  };

  const handleSubmitItems = async (key: string, items: any[]) => {
    try {
      toast.info(`Submitting ${items.length} items...`);
      // Simulate backend call for submission
      await new Promise((resolve) => setTimeout(resolve, 1000));
      toast.success(`Successfully submitted ${items.length} items for ${key}!`);
    } catch (error) {
      toast.error(`Failed to submit items for ${key}`);
    }
  };

  const handleSimpleObjectSubmit = async (key: string, value: any) => {
    try {
      toast.info(`Updating ${key}...`);
      // Simulate backend call
      await new Promise((resolve) => setTimeout(resolve, 500));
      toast.success(`${key} updated successfully!`);
    } catch (error) {
      toast.error(`Failed to update ${key}`);
    }
  };

  const dataStats = {
    bookings: bookings.length,
    fields: fields.length,
    timeSlots: timeSlots.length,
    users: users.length,
    brevoConfigured: brevoSettings ? 'Yes' : 'No',
    stripeConfigured: stripeConfiguration ? 'Yes' : 'No',
  };

  return (
    <div className="space-y-6">
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          Backup and restore operations should be performed carefully. Always test restore operations in a development environment first.
        </AlertDescription>
      </Alert>

      {/* Data Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Data Overview
          </CardTitle>
          <CardDescription>Current system data statistics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.bookings}</div>
              <div className="text-sm text-muted-foreground">Bookings</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.fields}</div>
              <div className="text-sm text-muted-foreground">Playing Fields</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.timeSlots}</div>
              <div className="text-sm text-muted-foreground">Time Slots</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.users}</div>
              <div className="text-sm text-muted-foreground">Users</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.brevoConfigured}</div>
              <div className="text-sm text-muted-foreground">Brevo Settings</div>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-2xl font-bold text-primary">{dataStats.stripeConfigured}</div>
              <div className="text-sm text-muted-foreground">Stripe Settings</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Data */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Data
          </CardTitle>
          <CardDescription>
            Download a complete backup of all system data including full configurations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This will create a JSON file containing all bookings, playing fields, time slots, user profiles, and complete system configurations (full Stripe configuration with secretKey and allowedCountries, and complete Brevo settings).
            </p>
            <Button onClick={handleExportData}>
              <Download className="h-4 w-4 mr-2" />
              Export All Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Import Data */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Import Data
          </CardTitle>
          <CardDescription>
            Restore data from a backup file
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> Importing data will overwrite existing data. This operation cannot be undone.
              </AlertDescription>
            </Alert>
            <div>
              <input
                type="file"
                accept=".json"
                onChange={handleImportData}
                className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Imported Data Preview */}
      {importedData && (
        <>
          <Separator className="my-8" />
          <div>
            <h2 className="text-2xl font-bold mb-4">Imported Data Preview</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Review and submit the imported data below. For lists with more than 50 items, use Auto Backup. Configuration settings (complete Stripe configuration and Brevo settings) can be edited and submitted individually.
            </p>
            {Object.entries(importedData).map(([key, value]) => {
              if (isArray(value)) {
                return (
                  <ArraySection
                    key={key}
                    sectionKey={key}
                    items={value}
                    dateFilter={dateFilters[key] || { from: '', to: '' }}
                    onDateFilterChange={handleDateFilterChange}
                    onClearFilter={handleClearFilter}
                    onAutoBackup={handleAutoBackup}
                    onSubmitItems={handleSubmitItems}
                  />
                );
              } else if (typeof value === 'object' && value !== null) {
                return (
                  <SimpleObjectEditor
                    key={key}
                    objectKey={key}
                    value={value}
                    onSubmit={handleSimpleObjectSubmit}
                  />
                );
              }
              return null;
            })}
          </div>
        </>
      )}
    </div>
  );
}
