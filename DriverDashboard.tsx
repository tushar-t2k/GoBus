
import React, { useState, useEffect, useCallback } from "react";
import { ActiveBus } from "@/entities/ActiveBus";
import { BusRoute } from "@/entities/BusRoute";
import { User } from "@/entities/User";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    Play, 
    Square, 
    AlertTriangle, 
    MapPin, 
    Clock, 
    Route,
    Shield,
    Navigation
} from "lucide-react";
import { format } from "date-fns";

export default function DriverDashboard() {
  const [user, setUser] = useState(null);
  const [activeBus, setActiveBus] = useState(null);
  const [assignedRoutes, setAssignedRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation not supported"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => reject(error),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  };

  const updateLocation = useCallback(async () => {
    if (!activeBus || !isTracking) return;

    try {
      const location = await getCurrentLocation();
      setCurrentLocation(location);

      await ActiveBus.update(activeBus.id, {
        current_latitude: location.latitude,
        current_longitude: location.longitude,
        last_location_update: new Date().toISOString()
      });

    } catch (error) {
      console.error("Error updating location:", error);
    }
  }, [activeBus, isTracking]);

  useEffect(() => {
    loadDriverData();
  }, []);

  useEffect(() => {
    if (isTracking) {
      const interval = setInterval(updateLocation, 5000); // Update every 5 seconds
      return () => clearInterval(interval);
    }
  }, [isTracking, updateLocation]);

  const loadDriverData = async () => {
    try {
      const currentUser = await User.me();
      
      if (currentUser.role !== 'driver') {
        setError("Access denied. Driver credentials required.");
        setLoading(false);
        return;
      }

      setUser(currentUser);

      // Load assigned routes
      if (currentUser.assigned_routes) {
        const routes = await Promise.all(
          currentUser.assigned_routes.map(routeId => 
            BusRoute.filter({ route_number: routeId }).then(routes => routes[0])
          )
        );
        setAssignedRoutes(routes.filter(Boolean));
      }

      // Check if already tracking
      const existingBus = await ActiveBus.filter({ 
        driver_id: currentUser.id, 
        status: 'active' 
      });
      
      if (existingBus.length > 0) {
        setActiveBus(existingBus[0]);
        setIsTracking(true);
        const route = await BusRoute.filter({ id: existingBus[0].route_id });
        setSelectedRoute(route[0]);
      }

    } catch (error) {
      setError("Failed to load driver data. Please try again.");
      console.error("Error:", error);
    }
    setLoading(false);
  };

  const startRoute = async (route) => {
    try {
      setError(null);
      const location = await getCurrentLocation();
      setCurrentLocation(location);

      const busData = {
        route_id: route.id,
        driver_id: user.id,
        current_latitude: location.latitude,
        current_longitude: location.longitude,
        status: 'active',
        next_stop: route.start_stop || 'Starting point',
        speed: 0,
        last_location_update: new Date().toISOString()
      };

      const newBus = await ActiveBus.create(busData);
      setActiveBus(newBus);
      setSelectedRoute(route);
      setIsTracking(true);

      // Update user status
      await User.updateMyUserData({ status: 'active' });

    } catch (error) {
      setError("Failed to start route. Please check GPS permissions.");
      console.error("Error starting route:", error);
    }
  };

  const stopRoute = async () => {
    try {
      if (activeBus) {
        await ActiveBus.update(activeBus.id, { status: 'offline' });
        await ActiveBus.delete(activeBus.id);
      }
      
      await User.updateMyUserData({ status: 'inactive' });
      
      setActiveBus(null);
      setSelectedRoute(null);
      setIsTracking(false);
      setCurrentLocation(null);

    } catch (error) {
      setError("Failed to stop route tracking.");
      console.error("Error stopping route:", error);
    }
  };

  const reportEmergency = async () => {
    if (!activeBus) return;

    try {
      await ActiveBus.update(activeBus.id, { status: 'emergency' });
      setActiveBus({ ...activeBus, status: 'emergency' });
      alert("Emergency alert sent! Dispatch has been notified.");
    } catch (error) {
      setError("Failed to send emergency alert.");
    }
  };

  const clearEmergency = async () => {
    if (!activeBus) return;

    try {
      await ActiveBus.update(activeBus.id, { status: 'active' });
      setActiveBus({ ...activeBus, status: 'active' });
    } catch (error) {
      setError("Failed to clear emergency status.");
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading driver dashboard...</p>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-red-50">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-6 text-center">
            <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">Access Denied</h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <Button onClick={() => User.logout()} className="w-full">
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-6">
      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Driver Dashboard</h1>
              <p className="text-gray-600">Welcome back, {user?.full_name}</p>
            </div>
          </div>
          
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        {/* Status Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-500" />
                Current Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Driver Status</span>
                  <Badge 
                    className={`${
                      isTracking ? 'bg-green-500' : 'bg-gray-500'
                    } text-white`}
                  >
                    {isTracking ? 'Active' : 'Off Duty'}
                  </Badge>
                </div>
                {selectedRoute && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Route</span>
                    <span className="font-medium">{selectedRoute.route_number}</span>
                  </div>
                )}
                {currentLocation && (
                  <div className="text-xs text-gray-500">
                    Location updated: {format(new Date(), 'HH:mm:ss')}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Route className="w-5 h-5 text-purple-500" />
                Assigned Routes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {assignedRoutes.length > 0 ? (
                  assignedRoutes.map((route, index) => (
                    <div key={route.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                      <div>
                        <span className="font-medium text-sm">{route.route_number}</span>
                        <p className="text-xs text-gray-600">{route.route_name}</p>
                      </div>
                      {selectedRoute?.id === route.id && (
                        <Badge variant="outline" className="text-xs">Active</Badge>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-500">No routes assigned</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="w-5 h-5 text-green-500" />
                Session Info
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Driver ID</span>
                  <span className="font-medium text-sm">{user?.driver_id || 'Not set'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">License</span>
                  <span className="font-medium text-sm">{user?.license_number || 'Not set'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Login Time</span>
                  <span className="font-medium text-sm">{format(new Date(), 'HH:mm')}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Control Panel */}
        <div className="grid lg:grid-cols-2 gap-8">
          
          {/* Route Selection / Control */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Navigation className="w-5 h-5" />
                Route Control
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              
              {!isTracking ? (
                <div>
                  <h3 className="font-semibold mb-3">Select Route to Start</h3>
                  <div className="space-y-3">
                    {assignedRoutes.map((route) => (
                      <div key={route.id} className="p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium">{route.route_number}</h4>
                            <p className="text-sm text-gray-600">{route.route_name}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {route.start_stop} → {route.end_stop}
                            </p>
                          </div>
                          <Button
                            onClick={() => startRoute(route)}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <Play className="w-4 h-4 mr-2" />
                            Start Route
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="font-semibold mb-3">Active Route</h3>
                  <div className="p-4 bg-green-50 border border-green-200 rounded-lg mb-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-medium text-green-800">{selectedRoute?.route_number}</h4>
                        <p className="text-sm text-green-700">{selectedRoute?.route_name}</p>
                        <Badge className="bg-green-500 text-white mt-2">
                          GPS Tracking Active
                        </Badge>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <Button
                      onClick={stopRoute}
                      variant="destructive"
                      className="w-full"
                    >
                      <Square className="w-4 h-4 mr-2" />
                      End Route
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Emergency & Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Emergency Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              
              {activeBus?.status === 'emergency' ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                    <h3 className="font-semibold text-red-800">Emergency Active</h3>
                  </div>
                  <p className="text-sm text-red-700 mb-4">
                    Emergency alert has been sent to dispatch. Passengers have been notified.
                  </p>
                  <Button
                    onClick={clearEmergency}
                    className="w-full bg-red-600 hover:bg-red-700"
                  >
                    Clear Emergency
                  </Button>
                </div>
              ) : (
                <div>
                  <h3 className="font-semibold mb-3">Emergency Alert</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Use this button only in case of genuine emergencies. This will alert dispatch and notify passengers.
                  </p>
                  <Button
                    onClick={reportEmergency}
                    variant="destructive"
                    className="w-full"
                    disabled={!isTracking}
                  >
                    <AlertTriangle className="w-4 h-4 mr-2" />
                    Report Emergency
                  </Button>
                </div>
              )}

              {/* Additional Controls */}
              <div className="pt-4 border-t">
                <h3 className="font-semibold mb-3">Quick Actions</h3>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={!isTracking}
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    Update Next Stop
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={!isTracking}
                  >
                    <Clock className="w-4 h-4 mr-2" />
                    Report Delay
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
