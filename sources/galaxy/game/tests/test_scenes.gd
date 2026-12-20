extends SceneTree

var failed := 0
var passed := 0

class Investigation extends "res://main.gd":
	func press(index: int) -> void:
		buttons[index].pressed.emit()

	func press_named(label: String) -> void:
		for button in buttons:
			if button.text == label:
				button.pressed.emit()
				return

	func _save() -> void:
		pass

	func _restore() -> void:
		pass

	func mouse(point: Vector2, pressed: bool) -> void:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point
		event.pressed = pressed
		_input(event)

	func drag_to(point: Vector2) -> void:
		var event := InputEventMouseMotion.new()
		event.position = point
		_input(event)


func check(value: bool, label: String) -> void:
	if value:
		passed += 1
	else:
		failed += 1
		push_error("FAIL " + label)


func play(game: Investigation) -> bool:
	check(game.buttons[0].text.begins_with("进屋"), "new game opens outside the observatory")
	check(game._valid_snapshot({"scene":1, "evidence":[]}), "saved page snapshots pass the restore guard")
	check(game._valid_snapshot({"scene":1.0, "evidence":[]}), "numeric JSON page snapshots pass the restore guard")
	check(not game._valid_snapshot({"scene":4, "evidence":[]}), "out-of-range pages are rejected from back history")
	game._restore_history([{"scene":1, "evidence":[]}])
	check(game.history.size() == 1, "valid saved back history is restored")
	game._restore_history([])
	game.press(0)
	check(game.buttons[0].text.begins_with("接过"), "Caroline hands the player the notebook")
	game.press_named("上一页")
	check(game.opening == game.Opening.STREET and game.history.is_empty(), "previous returns to the last story page")
	game.press(0)
	check(game.buttons[0].text.begins_with("接过"), "story can continue after going back")
	game.press(0)
	check(game.buttons[0].text.begins_with("打开望远镜") and not game.found, "briefing precedes the star chart")
	game.press(0)
	game.press(0)
	check(not game.found and not game.feedback.is_empty(), "a charted star gives a retry")
	game.press(1)
	game.press(1)
	game.press(0)
	check(game.scene == 1 and game.beat == game.Beat.WORKSHOP, "workshop starts with the lamp interlude")
	game.press(0)
	game.press_named("重新开始")
	check(game.panel == "restart" and game.scene == 1, "restart asks before clearing progress")
	game.press_named("取消，继续调查")
	check(game.panel.is_empty() and game.scene == 1 and game.history.size() > 0, "restart confirmation can be cancelled")
	game.press(0)
	check(game.lens == 1, "workshop magnification advances")
	game.press_named("上一页")
	check(game.lens == 0, "previous reverses the last successful observation action")
	game.press(0)
	check(game.lens == 1 and not game.rules.has("E1"), "magnification reveals the disc before recording it")
	game.press(0)
	game.press(0)
	check(game.beat == game.Beat.CLOUDS, "passing nights have their own scene")
	game.press(0)
	game.press(0)
	check(game.visual.aim == game.Visual.SHIFT, "finder starts off target")
	game.press(0)
	check(game.aim == Vector2(22, -30) and not game.aligned and not game.rules.can_archive(), "a nudge pans the scope without recording motion")
	var start: Vector2 = game.Visual.CENTER + game.aim
	game.mouse(start, true)
	game.drag_to(start + Vector2(0, 10))
	check(game.visual.aim == Vector2(22, -20) and game.aim == Vector2(22, -30), "drag previews the scope position")
	game.mouse(start + Vector2(0, 10), false)
	check(game.aim == Vector2(22, -20) and not game.aligned, "partial drag preserves the aim")
	start = game.Visual.CENTER + game.aim
	game.mouse(start, true)
	game.mouse(game.Visual.CENTER, false)
	check(game.aligned and game.aim == Vector2.ZERO and not game.rules.has("E2"), "aligning both references leaves the target to be measured")
	game.press(1)
	game.press(0)
	check(game.scene == 3 and game.beat == game.Beat.COURIER, "two observations unlock the letter interlude")
	game.press(0)
	game.press(0)
	check(game.orbit_step == 0 and game.rules.round_index == 1, "filed position records open the observation desk")
	game.press(0)
	check(game.orbit_step == 1, "the worked calculation precedes matching")
	game.press(0)
	game.press(2)
	check(game.orbit_step == 2 and not game.rules.has("E4") and not game.feedback.is_empty(), "a poor fit cannot be filed")
	for i in 12:
		game.press(0)
	check(game.eccentricity == 5 and game.Fit.rms_error(5) < 1.0 and game.Fit.rms_error(0) > game.Fit.MAX_ERROR, "sample readings reward the computed eccentricity, not an exact circle")
	game.press(3)
	check(game.orbit_step == 1, "calculation can be reviewed")
	game.press(0)
	check(game.eccentricity == 5, "review preserves the adjusted model")
	game.press(2)
	game.press(1)
	game.press(0)
	game.press(0)
	game.press(2)
	check(game.rules.finished and game.final_second == "E6" and game.beat == game.Beat.EPILOGUE, "signature opens the epilogue")
	game.press(0)
	check(game.beat == game.Beat.NONE and game.buttons[0].text == "翻看调查手记", "closing the book opens the completed screen")
	game._reset()
	check(not game.rules.finished and game.rules.can_archive(), "replay retains observations")
	game.press_named("重新开始")
	check(game.panel == "restart", "restart control is available after completing the investigation")
	game.press_named("确认清空进度")
	check(game.opening == game.Opening.STREET and game.history.is_empty() and game.buttons[0].text.begins_with("进屋"), "confirming restart clears progress and its back history")
	game._restore_progress({"opening": 2})
	game._refresh()
	check(game.buttons[0].text.begins_with("打开望远镜"), "reload during the prologue resumes the assignment")
	game._restore_progress({"scene": 1, "briefing": true, "hypothesis": "彗星"})
	game._refresh()
	check(game.buttons[0].text.begins_with("换上") and game.hypothesis == "彗星", "legacy save resumes at the workshop")
	game._restart()
	var saved := {"scene": 3, "hypothesis": "彗星", "evidence": ["E1", "E2"], "round": 1, "orbit": true}
	game._restore_progress(saved)
	game._refresh()
	check(game.orbit_step == 0 and game.buttons[0].text.begins_with("沿着"), "legacy comparison resumes at the new calculation")
	game._restart()
	saved.merge({"orbit_step": 2, "eccentricity": 15}, true)
	game._restore_progress(saved)
	game._refresh()
	check(game.orbit_step == 2 and game.eccentricity == 15, "reload resumes a partially fitted orbit")
	game._restart()
	saved.merge({"evidence": ["E1", "E2", "E4", "E5"], "round": 3, "first": "E4", "second": "E5", "finished": true}, true)
	game._restore_progress(saved)
	game._refresh()
	check(game.rules.finished and game.beat == game.Beat.NONE and game.buttons[0].text == "翻看调查手记", "legacy completed save lands on the new final screen")
	return true


func _initialize() -> void:
	await process_frame
	for name in ["observatory", "workshop", "night", "archive"]:
		var packed: PackedScene = load("res://scenes/%s.tscn" % name)
		if not packed:
			failed += 1
			push_error("FAIL missing scene " + name)
			continue
		var scene: TextureRect = packed.instantiate()
		if scene.texture == null:
			failed += 1
			push_error("FAIL missing art " + name)
		else:
			passed += 1
		scene.queue_free()
	var game := Investigation.new()
	root.add_child(game)
	check(play(game), "investigation completed without a script error")
	game.free()
	print("Scenes: %d passed, %d failed" % [passed, failed])
	quit(1 if failed > 0 else 0)
