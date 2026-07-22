import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Users, Calendar, CreditCard, MapPin } from 'lucide-react';
import { useGetBookings, useGetAllUserProfiles, useGetPlayingFields } from '../../hooks/useQueries';
import { BookingState, PaymentStatus } from '../../backend';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

function getBookingStateLabel(state: any): string {
  if (state === BookingState.pending) return 'Pending';
  if (state === BookingState.confirmed) return 'Confirmed';
  if (state === BookingState.cancelled) return 'Cancelled';
  if (state === BookingState.completed) return 'Completed';
  return 'Unknown';
}

function getPaymentStatusLabel(status: any): string {
  if (status === PaymentStatus.unpaid) return 'Unpaid';
  if (status === PaymentStatus.paid) return 'Paid';
  if (status === PaymentStatus.cardpaid) return 'Card Paid';
  if (status === PaymentStatus.refunded) return 'Refunded';
  return 'Unknown';
}

function getSportLabel(sport: any): string {
  if (sport.__kind__ === 'tennis') return 'Tennis';
  if (sport.__kind__ === 'padel') return 'Padel';
  if (sport.__kind__ === 'badminton') return 'Badminton';
  if (sport.__kind__ === 'squash') return 'Squash';
  if (sport.__kind__ === 'tableTennis') return 'Table Tennis';
  if (sport.__kind__ === 'other') return sport.other;
  return 'Unknown';
}

export function StatisticsTab() {
  const { data: bookings = [] } = useGetBookings();
  const { data: users = [] } = useGetAllUserProfiles();
  const { data: fields = [] } = useGetPlayingFields();

  const stats = useMemo(() => {
    // Basic counts
    const totalBookings = bookings.length;
    const totalUsers = users.length;
    const totalFields = fields.length;
    const activeUsers = users.filter(u => u.active).length;

    // Booking states
    const bookingStates = bookings.reduce((acc, booking) => {
      const state = getBookingStateLabel(booking.state);
      acc[state] = (acc[state] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Payment status
    const paymentStatus = bookings.reduce((acc, booking) => {
      const status = getPaymentStatusLabel(booking.status_pay);
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Sports distribution
    const sportsDistribution = bookings.reduce((acc, booking) => {
      const sport = getSportLabel(booking.sport);
      acc[sport] = (acc[sport] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Revenue calculation
    const totalRevenue = bookings
      .filter(b => b.status_pay === PaymentStatus.paid || b.status_pay === PaymentStatus.cardpaid)
      .reduce((sum, booking) => sum + booking.price.amount, 0);

    // Monthly bookings (last 6 months)
    const now = new Date();
    const monthlyBookings: Array<{ month: string; bookings: number; revenue: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const monthBookings = bookings.filter(b => {
        const bookingDate = new Date(Number(b.created) / 1000000);
        return bookingDate >= month && bookingDate <= monthEnd;
      });
      
      monthlyBookings.push({
        month: month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        bookings: monthBookings.length,
        revenue: monthBookings
          .filter(b => b.status_pay === PaymentStatus.paid || b.status_pay === PaymentStatus.cardpaid)
          .reduce((sum, b) => sum + b.price.amount, 0),
      });
    }

    return {
      totalBookings,
      totalUsers,
      totalFields,
      activeUsers,
      totalRevenue,
      bookingStates,
      paymentStatus,
      sportsDistribution,
      monthlyBookings,
    };
  }, [bookings, users, fields]);

  const bookingStateData = Object.entries(stats.bookingStates).map(([name, value]) => ({
    name,
    value,
  }));

  const paymentStatusData = Object.entries(stats.paymentStatus).map(([name, value]) => ({
    name,
    value,
  }));

  const sportsData = Object.entries(stats.sportsDistribution).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalBookings}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeUsers}</div>
            <p className="text-xs text-muted-foreground">
              of {stats.totalUsers} total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Playing Fields</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalFields}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Bookings Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Monthly Bookings & Revenue
          </CardTitle>
          <CardDescription>Bookings and revenue over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.monthlyBookings}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="bookings" fill="#8884d8" name="Bookings" />
              <Bar dataKey="revenue" fill="#82ca9d" name="Revenue ($)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Booking States */}
        <Card>
          <CardHeader>
            <CardTitle>Booking States</CardTitle>
            <CardDescription>Distribution of booking statuses</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={bookingStateData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {bookingStateData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Payment Status */}
        <Card>
          <CardHeader>
            <CardTitle>Payment Status</CardTitle>
            <CardDescription>Payment distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={paymentStatusData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {paymentStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Sports Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Sports Popularity</CardTitle>
            <CardDescription>Bookings by sport type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {sportsData.map((sport, index) => (
                <div key={sport.name} className="flex items-center justify-between">
                  <span className="text-sm">{sport.name}</span>
                  <Badge variant="secondary">{sport.value}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
