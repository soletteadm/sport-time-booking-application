import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Check, Settings } from 'lucide-react';
import { useFileUrl } from '../blob-storage/FileStorage';
import type { PlayingField, SportKind } from '../backend';

interface PlayingFieldGridProps {
  fields: PlayingField[];
  selectedFieldId?: string;
  onFieldSelect: (fieldId: string) => void;
  showPrices?: boolean;
  compact?: boolean;
  editable?: boolean;
  showEditButton?: boolean;
  onEditField?: (fieldId: string) => void;
}

function getSportLabel(sport: SportKind): string {
  if (sport.__kind__ === 'tennis') return 'Tennis';
  if (sport.__kind__ === 'padel') return 'Padel';
  if (sport.__kind__ === 'badminton') return 'Badminton';
  if (sport.__kind__ === 'squash') return 'Squash';
  if (sport.__kind__ === 'tableTennis') return 'Table Tennis';
  if (sport.__kind__ === 'other') return sport.other;
  return 'Unknown';
}

function FieldImage({ imagePath, compact = false }: { imagePath?: string; compact?: boolean }) {
  const { data: imageUrl } = useFileUrl(imagePath || '');
  const imageHeight = compact ? 'h-16' : 'h-32';
  
  if (!imagePath || !imageUrl) {
    return (
      <div className={`w-full ${imageHeight} bg-gradient-to-br from-primary/20 to-secondary/20 rounded-lg flex items-center justify-center`}>
        <MapPin className={`${compact ? 'h-4 w-4' : 'h-8 w-8'} text-muted-foreground`} />
      </div>
    );
  }

  return (
    <img 
      src={imageUrl} 
      alt="Playing field" 
      className={`w-full ${imageHeight} object-cover rounded-lg`}
    />
  );
}

export function PlayingFieldGrid({ 
  fields, 
  selectedFieldId, 
  onFieldSelect, 
  showPrices = false, 
  compact = false,
  editable = false,
  showEditButton = false,
  onEditField
}: PlayingFieldGridProps) {
  if (fields.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">No playing fields available</p>
      </div>
    );
  }

  const gridCols = compact ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
  const cardPadding = compact ? 'p-2' : 'p-4';
  const spacing = compact ? 'space-y-2' : 'space-y-3';
  const textSizes = compact ? {
    title: 'text-sm',
    badge: 'text-xs',
    location: 'text-xs',
    price: 'text-xs'
  } : {
    title: 'font-medium',
    badge: 'text-xs',
    location: 'text-sm',
    price: 'text-xs'
  };

  const handleFieldClick = (fieldId: string, event: React.MouseEvent) => {
    // Don't trigger field selection if edit button was clicked
    if ((event.target as HTMLElement).closest('.edit-button')) {
      return;
    }
    onFieldSelect(fieldId);
  };

  const handleEditClick = (fieldId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (onEditField) {
      onEditField(fieldId);
    }
  };

  return (
    <div className={`grid ${gridCols} gap-${compact ? '2' : '4'}`}>
      {fields.map((field) => {
        const isSelected = selectedFieldId === field.id;
        
        return (
          <Card 
            key={field.id} 
            className={`cursor-pointer transition-all hover:shadow-md ${
              isSelected ? 'ring-2 ring-primary shadow-md' : ''
            }`}
            onClick={(e) => handleFieldClick(field.id, e)}
          >
            <CardContent className={cardPadding}>
              <div className={spacing}>
                <div className="relative">
                  <FieldImage imagePath={field.image} compact={compact} />
                  {isSelected && (
                    <div className={`absolute ${compact ? 'top-1 right-1' : 'top-2 right-2'} bg-primary text-primary-foreground rounded-full p-1`}>
                      <Check className={`${compact ? 'h-3 w-3' : 'h-4 w-4'}`} />
                    </div>
                  )}
                  {showEditButton && onEditField && (
                    <div className={`absolute ${compact ? 'top-1 left-1' : 'top-2 left-2'}`}>
                      <Button
                        size="sm"
                        variant="secondary"
                        className={`edit-button ${compact ? 'h-6 w-6 p-0' : 'h-8 w-8 p-0'}`}
                        onClick={(e) => handleEditClick(field.id, e)}
                      >
                        <Settings className={`${compact ? 'h-3 w-3' : 'h-4 w-4'}`} />
                      </Button>
                    </div>
                  )}
                </div>
                
                <div className={compact ? 'space-y-1' : 'space-y-2'}>
                  <div className="flex items-center justify-between">
                    <h3 className={`${textSizes.title} truncate`}>{field.name}</h3>
                    <Badge variant="secondary" className={textSizes.badge}>
                      {getSportLabel(field.sport)}
                    </Badge>
                  </div>
                  
                  <div className={`flex items-center gap-1 ${textSizes.location} text-muted-foreground`}>
                    <MapPin className={`${compact ? 'h-2 w-2' : 'h-3 w-3'}`} />
                    <span className="truncate">{field.location}</span>
                  </div>
                  
                  {showPrices && (
                    <div className={`${compact ? 'space-y-0.5' : 'space-y-1'} ${textSizes.price}`}>
                      <div className="flex justify-between">
                        <span>Match:</span>
                        <span className="font-medium">
                          {field.default_match_price.amount} {field.default_match_price.currency}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Training:</span>
                        <span className="font-medium">
                          {field.default_training_price.amount} {field.default_training_price.currency}
                        </span>
                      </div>
                    </div>
                  )}
                  
                  <Badge 
                    variant={field.available ? "default" : "outline"} 
                    className={`w-full justify-center ${textSizes.badge}`}
                  >
                    {field.available ? 'Available' : 'Unavailable'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
