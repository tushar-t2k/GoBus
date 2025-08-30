
import React, { useState, useEffect, useCallback } from "react";
import { BusRoute } from "@/entities/BusRoute";
import { BusStop } from "@/entities/BusStop";
import { ActiveBus } from "@/entities/ActiveBus";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createPageUrl } from "@/utils";
import { 
    Search, 
    MapPin, 
    Clock, 
    Navigation, 
    Route,
    ArrowRight
} from "lucide-react";
import { format } from "date-fns";

export default function RouteFinder() {
const [routes, setRoutes] = useState<BusRoute[]>([]);
const [stops, setStops] = useState<BusStop[]>([]);
const [activeBuses, setActiveBuses] = useState<ActiveBus[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
const [filteredRoutes, setFilteredRoutes] = useState<BusRoute[]>([]);
const [selectedRoute, setSelectedRoute] = useState<BusRoute | null>(null);
const [nearbyStops, setNearbyStops] = useState<BusStop[]>([]);
  const [loading, setLoading] = useState(true);

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const filterRoutes = useCallback(() => {
    if (!searchTerm) {
      setFilteredRoutes(routes);
      return;
    }

    const filtered = routes.filter(route =>
      route.route_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      route.route_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      route.start_stop?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      route.end_stop?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setFilteredRoutes(filtered);
  }, [searchTerm, routes]);
  
  const findNearbyStops = useCallback((lat, lng) => {
    const nearby = stops.filter(stop => {
      const distance = calculateDistance(lat, lng, stop.latitude, stop.longitude);
      return distance <= 1; // Within 1km
    }).sort((a, b) => {
      const distA = calculateDistance(lat, lng, a.latitude, a.longitude);
      const distB = calculateDistance(lat, lng, b.latitude, b.longitude);
      return distA - distB;
    }).slice(0, 5); // Top 5 nearest stops

    setNearbyStops(nearby);
  }, [stops]);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterRoutes();
  }, [searchTerm, routes, filterRoutes]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          findNearbyStops(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          console.log("Location access denied");
        }
      );
    }
  }, [stops, findNearbyStops]);

  const loadData = async () => {
    try {
      const [routesData, stopsData, busesData] = await Promise.all([
        BusRoute.filter({ active: true }),
        BusStop.list(),
        ActiveBus.filter({ status: 'active' })
      ]);

      setRoutes(routesData);
      setStops(stopsData);
      setActiveBuses(busesData);
      setFilteredRoutes(routesData);
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setLoading(false);
  };

  const getActiveBusForRoute = (routeId) => {
    return activeBuses.find(bus => bus.route_id === routeId);
  };

  const getRouteStops = (route) => {
    if (!route.stops) return [];
    return route.stops.map(stopId => 
      stops.find(stop => stop.id === stopId)
    ).filter(Boolean);
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading routes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Route Finder</h1>
          <p className="text-gray-600">Find the best routes and get real-time bus information</p>
        </div>

        {/* Search */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <Input
                placeholder="Search by route number, name, or stop..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-12 text-lg"
              />
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-3 gap-8">
          
          {/* Routes List */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Route className="w-5 h-5" />
                  Available Routes ({filteredRoutes.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {filteredRoutes.map((route) => {
                    const activeBus = getActiveBusForRoute(route.id);
                    return (
                      <div
                        key={route.id}
                        className={`p-4 border rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md ${
                          selectedRoute?.id === route.id ? 'border-blue-500 bg-blue-50' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => setSelectedRoute(route)}
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <Badge variant="outline" className="font-semibold text-lg px-3 py-1">
                                {route.route_number}
                              </Badge>
                              {activeBus && (
                                <Badge className="bg-green-500 text-white text-xs">
                                  Live
                                </Badge>
                              )}
                            </div>
                            <h3 className="font-semibold text-gray-900 mb-1">
                              {route.route_name}
                            </h3>
                            <div className="flex items-center text-sm text-gray-600 gap-2">
                              <span>{route.start_stop}</span>
                              <ArrowRight className="w-4 h-4" />
                              <span>{route.end_stop}</span>
                            </div>
                          </div>
                          <div className="text-right text-sm">
                            {route.estimated_duration && (
                              <div className="flex items-center gap-1 text-gray-500">
                                <Clock className="w-4 h-4" />
                                <span>{route.estimated_duration} min</span>
                              </div>
                            )}
                            {activeBus && (
                              <div className="mt-1 text-green-600 font-medium">
                                Next: {activeBus.next_stop}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        {activeBus && (
                          <div className="flex items-center gap-4 text-xs text-gray-500 pt-2 border-t">
                            <span>Speed: {activeBus.speed || 0} km/h</span>
                            <span>
                              Updated: {format(new Date(activeBus.last_location_update), 'HH:mm')}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {filteredRoutes.length === 0 && (
                    <div className="text-center py-12">
                      <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-500 mb-2">No routes found</h3>
                      <p className="text-gray-400">Try searching with different keywords</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            
            {/* Nearby Stops */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5" />
                  Nearby Stops
                </CardTitle>
              </CardHeader>
              <CardContent>
                {nearbyStops.length > 0 ? (
                  <div className="space-y-3">
                    {nearbyStops.map((stop) => (
                      <div key={stop.id} className="p-3 bg-gray-50 rounded-lg">
                        <h4 className="font-medium text-sm">{stop.stop_name}</h4>
                        <p className="text-xs text-gray-600 mb-2">{stop.address}</p>
                        <div className="flex flex-wrap gap-1">
                          {stop.routes_served?.slice(0, 3).map((route) => (
                            <Badge key={route} variant="secondary" className="text-xs">
                              {route}
                            </Badge>
                          ))}
                          {stop.routes_served?.length > 3 && (
                            <Badge variant="secondary" className="text-xs">
                              +{stop.routes_served.length - 3}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    Enable location to see nearby stops
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Route Details */}
            {selectedRoute && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Navigation className="w-5 h-5" />
                    Route Details
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-lg mb-2">
                        {selectedRoute.route_number}
                      </h3>
                      <p className="text-gray-600 mb-3">{selectedRoute.route_name}</p>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-500">From:</span>
                          <span className="font-medium">{selectedRoute.start_stop}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">To:</span>
                          <span className="font-medium">{selectedRoute.end_stop}</span>
                        </div>
                        {selectedRoute.estimated_duration && (
                          <div className="flex justify-between">
                            <span className="text-gray-500">Duration:</span>
                            <span className="font-medium">{selectedRoute.estimated_duration} min</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Route Stops */}
                    <div>
                      <h4 className="font-semibold mb-3">All Stops</h4>
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {getRouteStops(selectedRoute).map((stop, index) => (
                          <div key={stop.id} className="flex items-center gap-2 text-sm">
                            <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
                              {index + 1}
                            </div>
                            <span>{stop.stop_name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button className="w-full" onClick={() => window.open(createPageUrl('LiveMap'), '_self')}>
                      <MapPin className="w-4 h-4 mr-2" />
                      View on Map
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
