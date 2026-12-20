class_name GalaxyRules
extends RefCounted

const E1 := "E1"
const E2 := "E2"
const E3 := "E3"
const E4 := "E4"
const E5 := "E5"
const E6 := "E6"

const SAME_REFERENCE := "same_reference"
const ORBIT_SHAPE := "orbit_shape"
const SEEN_NOT_RECOGNIZED := "seen_not_recognized"

const _EVIDENCE := [E1, E2, E3, E4, E5, E6]
const _ARCHIVE_EVIDENCE := [E4, E5, E6]
const _ROUND_RELATIONS := [
	[SAME_REFERENCE, "same_reference_motion", "same_reference_stars", "reference_stars_same", "same_reference_system", "reference_stars", "same_reference_target_moved", "same_reference_different_nights", "reference_motion", "参考星相同，目标位置改变", "参考星相同目标位置改变", "同一参考系比较不同夜晚", "用同一参考系比较不同夜晚", "相对参考星发生位移"],
	[ORBIT_SHAPE, "near_circular_orbit", "near_circular", "orbit_differs", "different_orbit", "orbit_not_comet", "orbit_different_from_comet", "orbit_near_circular", "orbit_comparison", "motion_not_orbit_shape", "有移动并不能证明轨道形状", "移动不能证明轨道形状", "运动路径与彗星典型轨道不同", "近圆轨道与典型彗星轨道不同"],
	[SEEN_NOT_RECOGNIZED, "seen_not_identified", "seen_vs_recognized", "seen_not_known", "seeing_is_not_recognition", "seeing_is_not_recognizing", "history_not_recognition", "history_seen_not_recognized", "historical_sightings_not_recognition", "以前看见不等于认出", "看到不等于认出", "看到和认出不同", "以前看见不等于认出它是行星", "systematic_survey", "systematic_survey_not_luck", "systematic_survey_and_equipment", "systematic_survey_equipment", "systematic_observation", "method_equipment", "系统巡天加设备优势", "系统巡天与设备优势"],
]
const _FINISH_EVIDENCE := [E1, E2, E5, E6]
const _HISTORY_RELATIONS := ["history_not_recognition", "history_seen_not_recognized", "historical_sightings_not_recognition"]
const _SURVEY_RELATIONS := ["systematic_survey", "systematic_survey_not_luck", "systematic_survey_and_equipment", "systematic_survey_equipment", "systematic_observation", "method_equipment", "系统巡天加设备优势", "系统巡天与设备优势"]

# Zero-based claim index; 3 means the battle is ready for the ending.
var round_index: int = 0
var finished: bool = false
var _collected: Array[String] = []

var evidence_ids: Array[String]:
	get:
		return _collected.duplicate()


func collect(id: String) -> bool:
	if not _EVIDENCE.has(id):
		return false
	if _ARCHIVE_EVIDENCE.has(id) and not can_archive():
		return false
	if not _collected.has(id):
		_collected.append(id)
	return true


func has(id: String) -> bool:
	return _collected.has(id)


func can_archive() -> bool:
	return has(E1) and has(E2)


func answer(index: int, evidence: String, relation: String) -> Dictionary:
	if index < 0 or index > 2 or index != round_index:
		return _answer_result(false, "现在没有这轮对战；请从当前轮次继续。", false)
	if not can_archive():
		return _answer_result(false, "先收集 E1 的圆面与 E2 的位移，才能进入归档室。", false)
	if finished:
		return _answer_result(false, "结案已完成；可重开对战，证据仍会保留。", false)
	if not _EVIDENCE.has(evidence):
		if index == 2 and (evidence == "luck" or evidence == "好运" or evidence == "genius" or evidence == "天才"):
			return _answer_result(false, "这不解释为何过去的观察者没有继续跟踪。查 E5 的历史记录，或 E6 的巡天与设备对比。", false)
		return _answer_result(false, "这张证据不在档案里；请查看已收集的卡片。", false)
	if not has(evidence):
		return _answer_result(false, "这张证据还没收集；先查看对应档案，再回来回应。", false)

	match index:
		0:
			if evidence == E3:
				return _answer_result(false, "无尾不能解释两次记录的位置差。回看参考星是否相同；你可以换 E2，再试。", false)
			if evidence != E2:
				return _answer_result(false, "这轮要先确认位移是否真实；回看参考星，查看 E2 再试。", false)
		1:
			if evidence == E2:
				return _answer_result(false, "位移只说明它在动，不能单独说明轨道形状。看归档室的 E4，比较轨道，再选择关系。", false)
			if evidence == E3:
				return _answer_result(false, "无尾只是疑点，不能单独说明轨道。查看 E4，比较轨道形状。", false)
			if evidence == E1:
				return _answer_result(false, "圆面可以辅助观察，不能单独定案；查看 E4，比较轨道形状。", false)
			if evidence != E4:
				return _answer_result(false, "这轮要比较轨道形状；查看归档室的 E4，再选解释关系。", false)
		2:
			if evidence == E5 or evidence == E6:
				if relation == "luck" or relation == "好运" or relation == "天才" or relation == "genius":
					return _answer_result(false, "这不解释为何过去的观察者没有继续跟踪。查 E5 的历史记录，或 E6 的巡天与设备对比。", false)
			else:
				return _answer_result(false, "这张证据不能解释看到与认出的区别。查 E5 的历史记录，或 E6 的巡天与设备对比。", false)

	if not _valid_relation(index, evidence, relation):
		return _answer_result(false, _relation_feedback(index), false)
	round_index += 1
	match index:
		0:
			return _answer_result(true, "参考星相同，目标却移动了；这不是单看一晚就能判断的。", true)
		1:
			return _answer_result(true, "近圆轨道与典型彗星轨道不同；位移之外，还要看运动路径。", true)
	return _answer_result(true, "以前看见，不等于认出它是行星；记录、巡天与设备让这次观察能继续。", true)


func finish(first: String, second: String) -> Dictionary:
	if round_index < 3:
		return _finish_result(false, "先回应三轮论点，再连接两条证据结案。")
	if finished:
		return _finish_result(true, "结案已完成；可回看证据，或重开对战。")
	if not _EVIDENCE.has(first) or not _EVIDENCE.has(second):
		return _finish_result(false, "结案里的证据不在档案中；请选择两条已收集的卡片。")
	if first == second:
		return _finish_result(false, "结案需要两条不同证据；同一张卡不能重复支撑。")
	if not has(first) or not has(second):
		return _finish_result(false, "结案需要两条已收集的证据；先查看缺少的档案。")
	if first == E1 and second == E3 or first == E3 and second == E1:
		return _finish_result(false, "圆面与未见尾迹值得继续观察，但不足以排除彗星。还需要一条能说明轨道的证据。")
	if first == E1 and second == E2 or first == E2 and second == E1:
		return _finish_result(false, "圆面与位移可以形成值得继续调查的中间结论；要归档新行星，还需要 E4 的轨道证据。")
	if first == E5 and second == E6 or first == E6 and second == E5:
		return _finish_result(false, "这能解释为何以前可能错过，却不能单独判断天体类别。补上 E4，或选择其他可说明类别的证据。")
	if first != E4 and second != E4:
		return _finish_result(false, "还需要 E4 说明轨道，再用另一条证据支撑你的判断。")
	var other := second if first == E4 else first
	if not _FINISH_EVIDENCE.has(other):
		return _finish_result(false, "这两条证据不能分别支撑结案；E4 还需搭配 E1、E2、E5 或 E6。")
	finished = true
	match other:
		E1:
			return _finish_result(true, "E4 的近圆轨道支持行星判断；E1 的圆面说明它值得继续观察。")
		E2:
			return _finish_result(true, "E4 的近圆轨道支持行星判断；E2 的位移说明它确实在移动。")
		E5:
			return _finish_result(true, "E4 的近圆轨道支持行星判断；E5 说明以前看见不等于认出。")
	return _finish_result(true, "E4 的近圆轨道支持行星判断；E6 说明系统巡天与设备提高了发现机会。")


func reset_battle() -> void:
	round_index = 0
	finished = false


func _valid_relation(index: int, evidence: String, relation: String) -> bool:
	if not _ROUND_RELATIONS[index].has(relation):
		return false
	if index == 2:
		if _HISTORY_RELATIONS.has(relation) and evidence != E5:
			return false
		if _SURVEY_RELATIONS.has(relation) and evidence != E6:
			return false
	return true


func _relation_feedback(index: int) -> String:
	match index:
		0:
			return "证据已保留；请解释参考星相同、目标位置改变，而不是只说它看起来不同。"
		1:
			return "证据已保留；移动不能证明轨道形状。请说明近圆轨道与典型彗星轨道的不同。"
	return "证据已保留；请解释以前看见不等于认出，也可说明系统巡天与设备为何不只是好运。"


func _answer_result(ok: bool, feedback: String, advance: bool) -> Dictionary:
	return {"ok": ok, "feedback": feedback, "advance": advance}


func _finish_result(ok: bool, feedback: String) -> Dictionary:
	return {"ok": ok, "feedback": feedback}
