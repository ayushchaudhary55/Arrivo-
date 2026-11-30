const locationData = [
  ['Hathras', 'HT', ['Hathras Public School', 'Sunrise Academy'], ['Kailash Nagar', 'Avas Vikas', 'Sasni Gate', 'Nayaganj', 'Vishnu Puri', 'Mursan Gate']],
  ['Mathura', 'MT', ['Mathura Public School', 'Brij Valley Academy'], ['Krishna Nagar', 'Goverdhan Chauraha', 'Moti Kunj', 'Dampier Nagar', 'Maholi Road', 'Ganga Nagar']],
  ['Agra', 'AG', ['Agra Public Academy', 'Taj Valley School'], ['Dayalbagh', 'New Agra', 'Kamla Nagar', 'Balkeshwar', 'Gandhi Nagar', 'Vijay Nagar']],
  ['Aligarh', 'AL', ['Aligarh Public Academy', 'Scholars Valley School'], ['Civil Lines', 'Medical Road', 'Dodpur', 'Ramghat Road', 'Janakpuri', 'Naurangabad']],
] as const;

export const cities = locationData.map(([name, prefix, schoolNames, neighborhoods]) => ({
  id: prefix,
  name,
  state: 'Uttar Pradesh',
  schools: schoolNames.map((school, schoolIndex) => ({
    id: prefix + '-school-' + (schoolIndex + 1),
    name: school,
    buses: [0, 1, 2].map(index => {
      const fleetIndex = schoolIndex * 3 + index;
      const id = prefix + '-0' + (fleetIndex + 1);
      return {
        id,
        driver: ['Demo attendant Asha', 'Demo attendant Ravi', 'Demo attendant Noor'][index],
        routeId: id + '-route',
        routeName: ['North Loop', 'Central Loop', 'East Loop'][index],
        origin: { id: id + '-origin', name: school, sequence: 0, minutes: 0 },
        stops: Array.from({ length: 5 }, (_, stopIndex) => ({
          id: id + '-stop-' + (stopIndex + 1),
          name: neighborhoods[(fleetIndex + stopIndex) % neighborhoods.length] + ' ' + ['Gate', 'Junction', 'Corner'][index],
          sequence: stopIndex + 1,
          minutes: 3 + (fleetIndex + stopIndex) % 5,
        })),
      };
    }),
  })),
}));

export type DemoProfile = { name: string; role: 'Parent' | 'Driver' | 'School'; city: string; school: string; bus: string; stop: string };
export const departurePreferencesKey = 'arrivo.preferences.v1';
export const demoProfileKey = 'arrivo.demo-profile.v2';

export function demoAssignment(profile: DemoProfile) {
  const city = cities.find(item => item.id === profile.city);
  const school = city?.schools.find(item => item.id === profile.school);
  const bus = school?.buses.find(item => item.id === profile.bus);
  const index = bus?.stops.findIndex(item => item.id === profile.stop) ?? -1;
  if (!city || !school || !bus || index < 0) return null;
  return { city, school, bus, index };
}

export function readDemoProfile(value: string | null): DemoProfile | null {
  if (!value) return null;
  try {
    const profile = JSON.parse(value) as DemoProfile;
    return typeof profile.name === 'string' && ['Parent', 'Driver', 'School'].includes(profile.role)
      && demoAssignment(profile) ? profile : null;
  } catch {
    return null;
  }
}
