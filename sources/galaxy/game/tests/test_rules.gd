extends SceneTree

const Rules = preload("../systems/galaxy_rules.gd")

var passed := 0
var failed := 0


func _initialize() -> void:
	for test in ["workshop_night_orders", "archive_gate", "three_rounds", "invalid_choices", "alternate_third_round", "endings", "unknown_and_reset", "evidence_copy"]:
		if call(test) != true:
			failed += 1
			push_error("FAIL %s: test did not complete" % test)
	print("Results: %d passed, %d failed" % [passed, failed])
	quit(1 if failed > 0 else 0)


func check(actual, expected, label: String) -> void:
	if actual == expected:
		passed += 1
	else:
		failed += 1
		push_error("FAIL %s: expected %s, got %s" % [label, expected, actual])


func result(value: Dictionary, ok: bool, advance = null, label := "result") -> void:
	check(value.get("ok"), ok, label + " status")
	check(value.get("feedback") is String and not value.get("feedback").is_empty(), true, label + " feedback")
	if advance == null:
		check(value.keys().size(), 2, label + " keys")
	else:
		check(value.get("advance"), advance, label + " advance")
		check(value.keys().size(), 3, label + " keys")


func make_rules() -> Variant:
	return Rules.new()


func archive_rules() -> Variant:
	var rules = make_rules()
	rules.collect("E1")
	rules.collect("E2")
	return rules


func complete(rules, third := "E5") -> void:
	rules.collect("E4")
	rules.collect(third)
	result(rules.answer(0, "E2", "same_reference"), true, true, "round 1")
	result(rules.answer(1, "E4", "orbit_shape"), true, true, "round 2")
	result(rules.answer(2, third, "seen_not_recognized"), true, true, "round 3")


func workshop_night_orders() -> bool:
	for order in [["E1", "E2"], ["E2", "E1"]]:
		var rules = make_rules()
		check(rules.collect(order[0]), true, "first evidence collected")
		check(rules.can_archive(), false, "one evidence cannot open archive")
		check(rules.collect(order[1]), true, "second evidence collected")
		check(rules.can_archive(), true, "either order opens archive")
		check(rules.collect(order[0]), true, "repeat collection is harmless")
		check(rules.evidence_ids, order, "evidence order and no duplicates")
	var rules = make_rules()
	check(rules.collect("E3"), true, "optional evidence can be viewed independently")
	check(rules.can_archive(), false, "E3 does not replace E1 or E2")
	check(rules.collect("E1"), true, "workshop after optional evidence")
	check(rules.can_archive(), false, "E3 does not replace E2")
	check(rules.collect("E2"), true, "night after workshop")
	check(rules.can_archive(), true, "optional E3 not required")
	return true


func archive_gate() -> bool:
	var rules = make_rules()
	check(rules.round_index, 0, "battle starts at round zero")
	check(rules.finished, false, "battle not finished initially")
	for id in ["E4", "E5", "E6"]:
		check(rules.collect(id), false, "archive evidence gated " + id)
		check(rules.has(id), false, "gated evidence is absent " + id)
	rules.collect("E2")
	result(rules.answer(0, "E2", "same_reference"), false, false, "battle needs archive")
	rules.collect("E1")
	for id in ["E4", "E5", "E6"]:
		check(rules.collect(id), true, "archive evidence after gate " + id)
		check(rules.has(id), true, "archive evidence stored " + id)
	return true


func three_rounds() -> bool:
	var rules = archive_rules()
	check(rules.has("E3"), false, "optional evidence absent")
	result(rules.answer(1, "E4", "orbit_shape"), false, false, "cannot skip first round")
	result(rules.answer(0, "E2", "same_reference"), true, true, "same reference valid")
	check(rules.round_index, 1, "first success advances once")
	result(rules.answer(0, "E2", "same_reference"), false, false, "no replay while advanced")
	result(rules.answer(1, "E4", "orbit_shape"), false, false, "uncollected archive evidence")
	check(rules.round_index, 1, "invalid does not advance")
	rules.collect("E4")
	result(rules.answer(1, "E4", "orbit_shape"), true, true, "orbit valid")
	check(rules.round_index, 2, "second success advances")
	rules.collect("E5")
	result(rules.answer(2, "E5", "seen_not_recognized"), true, true, "recognition valid")
	check(rules.round_index, 3, "third success reaches ending")
	check(rules.finished, false, "battle success does not automatically finish")
	result(rules.answer(2, "E5", "seen_not_recognized"), false, false, "cannot answer after third")
	result(rules.answer(3, "E5", "seen_not_recognized"), false, false, "no fourth round")
	check(rules.evidence_ids, ["E1", "E2", "E4", "E5"], "answers never consume evidence")
	return true


func invalid_choices() -> bool:
	var rules = archive_rules()
	rules.collect("E3")
	rules.collect("E4")
	rules.collect("E5")
	rules.collect("E6")
	var round_one = rules.answer(0, "E3", "same_reference")
	result(round_one, false, false, "E3 invalid for first round")
	check(round_one.feedback.find("参考星") >= 0, true, "first mismatch gives reference hint")
	result(rules.answer(0, "E2", "orbit_shape"), false, false, "valid E2 wrong relation")
	check(rules.round_index, 0, "failed round one does not advance")
	result(rules.answer(0, "E2", "参考星相同，目标位置改变"), true, true, "Chinese relation supported")
	var round_two = rules.answer(1, "E2", "移动就能确认是彗星")
	result(round_two, false, false, "motion is not comet proof")
	check(round_two.feedback.find("轨道") >= 0, true, "second mismatch gives orbit hint")
	result(rules.answer(1, "E3", "orbit_shape"), false, false, "no tail not sufficient")
	result(rules.answer(1, "E1", "orbit_shape"), false, false, "disc alone not sufficient")
	result(rules.answer(1, "E4", "same_reference"), false, false, "valid E4 wrong relation")
	check(rules.round_index, 1, "failed round two does not advance")
	result(rules.answer(1, "E4", "近圆轨道与典型彗星轨道不同"), true, true, "Chinese orbit relation")
	var round_three = rules.answer(2, "E5", "好运")
	result(round_three, false, false, "luck cannot explain prior records")
	check(round_three.feedback.find("跟踪") >= 0, true, "third mismatch gives tracking hint")
	var luck = rules.answer(2, "好运", "好运")
	result(luck, false, false, "luck is not evidence")
	check(luck.feedback.find("跟踪") >= 0, true, "luck evidence gives tracking hint")
	result(rules.answer(2, "E6", "orbit_shape"), false, false, "valid E6 wrong relation")
	result(rules.answer(2, "E5", "systematic_survey"), false, false, "survey relation requires E6")
	result(rules.answer(2, "E6", "history_not_recognition"), false, false, "history-specific relation requires E5")
	result(rules.answer(2, "E4", "seen_not_recognized"), false, false, "orbit wrong for third")
	check(rules.round_index, 2, "failed round three does not advance")
	result(rules.answer(2, "E6", "以前看见不等于认出"), true, true, "Chinese recognition relation")
	return true


func alternate_third_round() -> bool:
	for id in ["E5", "E6"]:
		var rules = archive_rules()
		complete(rules, id)
		check(rules.round_index, 3, "alternate third evidence " + id)
		check(rules.has(id), true, "alternate evidence retained " + id)
		result(rules.finish("E4", "E2"), true, null, "ending after " + id)
	var rules = archive_rules()
	complete(rules, "E6")
	result(rules.finish("E4", "E6"), true, null, "E6 ending after E6 third round")
	rules.reset_battle()
	result(rules.answer(0, "E2", "same_reference"), true, true, "first after reset")
	result(rules.answer(1, "E4", "orbit_shape"), true, true, "second after reset")
	result(rules.answer(2, "E6", "systematic_survey"), true, true, "survey relation with E6")
	return true


func endings() -> bool:
	for pair in [["E4", "E1"], ["E4", "E2"], ["E4", "E5"], ["E4", "E6"], ["E2", "E4"], ["E6", "E4"]]:
		var rules = archive_rules()
		rules.collect("E4")
		rules.collect("E5")
		rules.collect("E6")
		result(rules.finish(pair[0], pair[1]), false, null, "cannot bypass rounds")
		complete(rules, "E5")
		var ending = rules.finish(pair[0], pair[1])
		result(ending, true, null, "accepted " + pair[0] + "+" + pair[1])
		check(rules.finished, true, "successful ending is final")
		var support = pair[1] if pair[0] == "E4" else pair[0]
		check(ending.feedback.find("E4") >= 0 and ending.feedback.find(support) >= 0, true, "ending explains evidence")
		result(rules.answer(2, "E5", "seen_not_recognized"), false, false, "no answer after ending")
		result(rules.finish(pair[0], pair[1]), true, null, "repeat ending is harmless")
	var rules = archive_rules()
	rules.collect("E3")
	complete(rules)
	rules.collect("E6")
	var middle = rules.finish("E1", "E2")
	result(middle, false, null, "E1+E2 is intermediate")
	check(middle.feedback.find("中间结论") >= 0, true, "intermediate feedback is explicit")
	var insufficient = rules.finish("E1", "E3")
	result(insufficient, false, null, "E1+E3 invalid")
	check(insufficient.feedback.find("不足以排除彗星") >= 0, true, "insufficient feedback is explicit")
	var history = rules.finish("E5", "E6")
	result(history, false, null, "E5+E6 invalid")
	check(history.feedback.find("不能单独判断天体类别") >= 0, true, "history-only feedback is explicit")
	result(rules.finish("E4", "E3"), false, null, "E4+E3 is not sufficient")
	result(rules.finish("E4", "E4"), false, null, "same evidence cannot repeat")
	check(rules.round_index, 3, "failed ending retains rounds")
	check(rules.finished, false, "failed ending does not finish")
	check(rules.evidence_ids.size(), 6, "failed ending retains every evidence")
	result(rules.finish("E4", "E6"), true, null, "ending can recover without replay")
	return true


func unknown_and_reset() -> bool:
	var rules = archive_rules()
	check(rules.collect("E99"), false, "unknown collection rejected")
	check(rules.collect(""), false, "empty collection rejected")
	check(rules.has("E99"), false, "unknown evidence is absent")
	result(rules.answer(-1, "E2", "same_reference"), false, false, "negative round")
	result(rules.answer(99, "E2", "same_reference"), false, false, "unknown round")
	result(rules.answer(0, "E99", "same_reference"), false, false, "unknown battle evidence")
	result(rules.answer(0, "E2", "unknown"), false, false, "unknown relation")
	check(rules.round_index, 0, "unknown attempts preserve state")
	complete(rules)
	result(rules.finish("E99", "E4"), false, null, "unknown ending evidence")
	result(rules.finish("E4", "E6"), false, null, "uncollected ending evidence")
	result(rules.finish("E4", "E2"), true, null, "ending before reset")
	var before = rules.evidence_ids
	rules.reset_battle()
	check(rules.round_index, 0, "reset returns to first round")
	check(rules.finished, false, "reset clears finished")
	check(rules.evidence_ids, before, "reset preserves all evidence")
	rules.reset_battle()
	check(rules.evidence_ids, before, "repeated reset is harmless")
	complete(rules)
	result(rules.finish("E4", "E2"), true, null, "battle can finish again after reset")
	return true


func evidence_copy() -> bool:
	var rules = archive_rules()
	var copy = rules.evidence_ids
	copy.append("E99")
	check(rules.evidence_ids, ["E1", "E2"], "public evidence is a copy")
	return true
