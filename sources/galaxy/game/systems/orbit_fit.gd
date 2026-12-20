extends RefCounted

const AXIS := 100.0
const STEP := 5
const INITIAL := 65
const MAX_ERROR := 3.0
const OBSERVATIONS := [[0, 95], [45, 96], [90, 100], [135, 103], [180, 105], [270, 100]]


static func radius(angle: float, eccentricity_percent: int) -> float:
	var e := eccentricity_percent / 100.0
	# Polar form of an ellipse with the Sun at the focus and angle zero at perihelion.
	return AXIS * (1 - e * e) / (1 + e * cos(angle))


static func rms_error(eccentricity_percent: int) -> float:
	var squared := 0.0
	for observation in OBSERVATIONS:
		squared += pow(radius(deg_to_rad(observation[0]), eccentricity_percent) - observation[1], 2)
	return sqrt(squared / OBSERVATIONS.size())
