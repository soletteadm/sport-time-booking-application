import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Users, Trash2, Upload, X } from 'lucide-react';
import { 
  useGetAllUserProfiles, 
  useUpdateUserProfile,
  useDeleteUserProfile,
  useGetBookings
} from '../../hooks/useQueries';
import { toast } from 'sonner';
import { Principal } from '@dfinity/principal';
import type { UserProfile } from '../../backend';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function UserManagementTab() {
  const { t } = useLanguage();
  const { data: allUsers = [] } = useGetAllUserProfiles();
  const { data: allBookings = [] } = useGetBookings();
  const updateUserProfile = useUpdateUserProfile();
  const deleteUserProfile = useDeleteUserProfile();

  // Filter states with localStorage persistence
  const [showAll, setShowAll] = useState(() => {
    const stored = localStorage.getItem('userManagement_showAll');
    return stored === 'true';
  });

  const [showOnlyPositive, setShowOnlyPositive] = useState(() => {
    const stored = localStorage.getItem('userManagement_showOnlyPositive');
    return stored === 'true';
  });

  const [fromDate, setFromDate] = useState(() => {
    const stored = localStorage.getItem('userManagement_fromDate');
    if (stored) return stored;
    // Default to 3 months back
    const date = new Date();
    date.setMonth(date.getMonth() - 3);
    return date.toISOString().split('T')[0];
  });

  const [toDate, setToDate] = useState(() => {
    const stored = localStorage.getItem('userManagement_toDate');
    if (stored) return stored;
    // Default to today
    return new Date().toISOString().split('T')[0];
  });

  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [userToEdit, setUserToEdit] = useState<UserProfile | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [editColor, setEditColor] = useState<string>('#3b82f6');

  // Persist filter states to localStorage
  useEffect(() => {
    localStorage.setItem('userManagement_showAll', showAll.toString());
  }, [showAll]);

  useEffect(() => {
    localStorage.setItem('userManagement_showOnlyPositive', showOnlyPositive.toString());
  }, [showOnlyPositive]);

  useEffect(() => {
    localStorage.setItem('userManagement_fromDate', fromDate);
  }, [fromDate]);

  useEffect(() => {
    localStorage.setItem('userManagement_toDate', toDate);
  }, [toDate]);

  // Validate toDate cannot be in the future
  const handleToDateChange = (value: string) => {
    const selectedDate = new Date(value);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    if (selectedDate > today) {
      toast.error('To date cannot be in the future');
      return;
    }
    
    setToDate(value);
  };

  // Filter users based on all criteria
  const filteredUsers = useMemo(() => {
    let filtered = [...allUsers];

    // Filter by active status
    if (!showAll) {
      filtered = filtered.filter(user => user.active);
    }

    // Filter by date range
    const fromTimestamp = new Date(fromDate).getTime();
    const toTimestamp = new Date(toDate).getTime() + (24 * 60 * 60 * 1000 - 1); // End of day

    filtered = filtered.filter(user => {
      const userCreatedMs = Number(user.created) / 1000000; // Convert nanoseconds to milliseconds
      return userCreatedMs >= fromTimestamp && userCreatedMs <= toTimestamp;
    });

    // Filter by positive users
    if (showOnlyPositive) {
      // Get admins
      const admins = filtered.filter(user => user.isroot);
      
      // Get users with bookings in last 3 months
      const threeMonthsAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);
      const usersWithRecentBookings = filtered.filter(user => {
        return allBookings.some(booking => {
          const bookingTime = Number(booking.created) / 1000000;
          return booking.user === user.id && bookingTime >= threeMonthsAgo;
        });
      });

      // Get last 10 added users (sorted by creation date)
      const sortedByCreation = [...filtered].sort((a, b) => 
        Number(b.created) - Number(a.created)
      );
      const last10Users = sortedByCreation.slice(0, 10);

      // Combine all three groups and remove duplicates
      const positiveUserIds = new Set([
        ...admins.map(u => u.id),
        ...usersWithRecentBookings.map(u => u.id),
        ...last10Users.map(u => u.id),
      ]);

      filtered = filtered.filter(user => positiveUserIds.has(user.id));
    }

    // Sort by creation date (newest first)
    return filtered.sort((a, b) => Number(b.created) - Number(a.created));
  }, [allUsers, allBookings, showAll, showOnlyPositive, fromDate, toDate]);

  const handleUserUpdate = async (user: UserProfile, updates: Partial<UserProfile>) => {
    const updatedUser: UserProfile = {
      ...user,
      ...updates,
      updated: BigInt(Date.now() * 1000000),
    };

    try {
      await updateUserProfile.mutateAsync({
        user: Principal.fromText(user.id),
        profile: updatedUser,
      });
      toast.success(t('admin.userUpdated'));
    } catch (error) {
      toast.error(t('admin.userUpdateError'));
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;

    try {
      await deleteUserProfile.mutateAsync(Principal.fromText(userToDelete.id));
      toast.success(t('userManagement.userDeleted'));
      setUserToDelete(null);
    } catch (error: any) {
      if (error.message?.includes('Cannot delete admin')) {
        toast.error(t('userManagement.cannotDeleteAdmin'));
      } else {
        toast.error(t('userManagement.userDeleteError'));
      }
      setUserToDelete(null);
    }
  };

  const handleEditUser = (user: UserProfile) => {
    setUserToEdit(user);
    setEditImagePreview(user.thumbnail_image || null);
    setEditColor(user.profile_color || '#3b82f6');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image size (max 70x70px)
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (event) => {
      img.onload = () => {
        if (img.width > 70 || img.height > 70) {
          toast.error(t('admin.imageSizeError'));
          return;
        }

        // Convert to base64 for storage
        setEditImagePreview(event.target?.result as string);
      };

      img.src = event.target?.result as string;
    };

    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setEditImagePreview(null);
  };

  const handleSaveEdit = async () => {
    if (!userToEdit) return;

    const updatedUser: UserProfile = {
      ...userToEdit,
      thumbnail_image: editImagePreview || undefined,
      profile_color: editColor || undefined,
      updated: BigInt(Date.now() * 1000000),
    };

    try {
      await updateUserProfile.mutateAsync({
        user: Principal.fromText(userToEdit.id),
        profile: updatedUser,
      });
      toast.success(t('admin.userUpdated'));
      setUserToEdit(null);
      setEditImagePreview(null);
      setEditColor('#3b82f6');
    } catch (error) {
      toast.error(t('admin.userUpdateError'));
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {t('admin.userManagement')}
          </CardTitle>
          <CardDescription>
            {t('admin.manageUsers')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Filters */}
          <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
            <h3 className="font-medium">{t('userManagement.filters')}</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Show All Toggle */}
              <div className="flex items-center space-x-2">
                <Switch
                  checked={showAll}
                  onCheckedChange={setShowAll}
                  id="showAll"
                />
                <Label htmlFor="showAll" className="cursor-pointer">
                  {t('userManagement.showAll')}
                </Label>
              </div>

              {/* Show Only Positive Users Toggle */}
              <div className="flex items-center space-x-2">
                <Switch
                  checked={showOnlyPositive}
                  onCheckedChange={setShowOnlyPositive}
                  id="showOnlyPositive"
                />
                <Label htmlFor="showOnlyPositive" className="cursor-pointer">
                  {t('userManagement.showOnlyPositive')}
                </Label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* From Date */}
              <div className="space-y-2">
                <Label htmlFor="fromDate">{t('userManagement.fromDate')}</Label>
                <Input
                  id="fromDate"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>

              {/* To Date */}
              <div className="space-y-2">
                <Label htmlFor="toDate">{t('userManagement.toDate')}</Label>
                <Input
                  id="toDate"
                  type="date"
                  value={toDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => handleToDateChange(e.target.value)}
                />
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              {t('userManagement.filterDescription')}
            </p>
          </div>

          {/* User Count */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {t('userManagement.showingUsers')}: {filteredUsers.length}
            </p>
          </div>

          <Separator />

          {/* User List */}
          <div className="space-y-4">
            {filteredUsers.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">{t('admin.noUsersFound')}</p>
            ) : (
              filteredUsers.map((user) => (
                <div key={user.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      {/* Thumbnail Image */}
                      {user.thumbnail_image ? (
                        <img 
                          src={user.thumbnail_image} 
                          alt={user.name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : user.profile_color ? (
                        <div 
                          className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold"
                          style={{ backgroundColor: user.profile_color }}
                        >
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-bold">
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      
                      <div className="flex-1">
                        <h4 className="font-medium">{user.name}</h4>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                        {user.mobile_phone && (
                          <p className="text-sm text-muted-foreground">{t('admin.mobile')}: {user.mobile_phone}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('myPages.memberSince')}: {new Date(Number(user.created) / 1000000).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-end">
                      {user.isroot && <Badge variant="destructive">{t('myPages.admin')}</Badge>}
                      {user.isinstructor && <Badge variant="secondary">{t('myPages.instructor')}</Badge>}
                      <Badge variant={user.active ? "default" : "outline"}>
                        {user.active ? t('myPages.active') : t('myPages.inactive')}
                      </Badge>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={user.isroot}
                        onCheckedChange={(checked) => 
                          handleUserUpdate(user, { isroot: checked })
                        }
                        disabled={updateUserProfile.isPending}
                      />
                      <Label>{t('admin.adminRights')}</Label>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={user.isinstructor}
                        onCheckedChange={(checked) => 
                          handleUserUpdate(user, { isinstructor: checked })
                        }
                        disabled={updateUserProfile.isPending}
                      />
                      <Label>{t('myPages.instructor')}</Label>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={user.active}
                        onCheckedChange={(checked) => 
                          handleUserUpdate(user, { active: checked })
                        }
                        disabled={updateUserProfile.isPending}
                      />
                      <Label>{t('myPages.active')}</Label>
                    </div>

                    {/* Edit Button */}
                    <div className="flex items-center justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditUser(user)}
                        disabled={updateUserProfile.isPending}
                      >
                        {t('common.edit')}
                      </Button>
                    </div>

                    {/* Delete Button - disabled for admin users */}
                    <div className="flex items-center justify-end">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setUserToDelete(user)}
                        disabled={user.isroot || deleteUserProfile.isPending}
                        className="gap-2"
                      >
                        <Trash2 className="h-4 w-4" />
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('userManagement.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('userManagement.confirmDelete')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit User Dialog */}
      <Dialog open={!!userToEdit} onOpenChange={(open) => !open && setUserToEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('admin.editField')}</DialogTitle>
            <DialogDescription>
              {t('admin.thumbnailImage')} & {t('admin.profileColor')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Image Upload */}
            <div className="space-y-2">
              <Label>{t('admin.thumbnailImage')}</Label>
              <div className="flex items-center gap-4">
                {editImagePreview ? (
                  <div className="relative">
                    <img 
                      src={editImagePreview} 
                      alt="Preview" 
                      className="w-16 h-16 rounded-full object-cover"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                      onClick={handleRemoveImage}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                
                <div className="flex-1">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="cursor-pointer"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('admin.imageSizeError')} (max 70x70px)
                  </p>
                </div>
              </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-2">
              <Label htmlFor="profileColor">{t('admin.profileColor')}</Label>
              <div className="flex items-center gap-4">
                <Input
                  id="profileColor"
                  type="color"
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  className="w-20 h-10 cursor-pointer"
                />
                <div 
                  className="w-10 h-10 rounded-full"
                  style={{ backgroundColor: editColor }}
                />
                <p className="text-sm text-muted-foreground flex-1">
                  {t('admin.selectColor')}
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUserToEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleSaveEdit} disabled={updateUserProfile.isPending}>
              {updateUserProfile.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
