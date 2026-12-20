extends SceneTree

var passed := 0
var failed := 0


func _initialize() -> void:
	for test in ["movement", "selection", "state"]:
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


func world() -> Node2D:
	var node = load("res://world.tscn").instantiate()
	root.add_child(node)
	node.configure([{"type": "knowledge_card"}, {"type": "quiz"}], 0, {"x": 1, "y": 7})
	return node


func movement() -> bool:
	var node = world()
	check(node.move("left"), false, "border blocks movement")
	check(node.move("right"), true, "walkable tile")
	check(node.position_tile, Vector2i(2, 7), "moves one tile")
	check(node.move("up"), true, "walkable up")
	check(node.move("up"), true, "walkable up again")
	check(node.move("up"), true, "walkable up third time")
	check(node.move("up"), true, "walkable up fourth time")
	check(node.move("up"), false, "rock blocks movement")
	check(node.walkable(Vector2i(5, 1)), false, "water blocks movement")
	check(node.walkable(Vector2i(15, 1)), false, "out of bounds")
	check(node.move("invalid"), false, "invalid direction")
	node.free()
	return true


func selection() -> bool:
	var node = world()
	var selections := []
	node.scene_selected.connect(func(index, focus): selections.append([index, focus]))
	node.move("right")
	node.move("up")
	node.move("right")
	check(selections, [[0, false]], "landing on a node previews it")
	node.enter()
	check(selections[-1], [0, true], "enter focuses current node")
	node.select(1, true)
	check(selections[-1], [1, true], "direct selection")
	node.select(9, true)
	check(selections.size(), 3, "unknown node ignored")
	node.free()
	return true


func state() -> bool:
	var node = world()
	node.configure([{"type": "quiz", "completed": true}, {"type": "knowledge_card"}], 1, {"x": 99, "y": 99}, true)
	check(node.active, 1, "active scene")
	check(node.position_tile, Vector2i(1, 7), "invalid position ignored")
	check(node.scenes[0].completed, true, "completed state")
	check(node.reduced_motion, true, "reduced motion")
	node.configure([], 0, null)
	check(node.node_at(Vector2i(3, 6)), -1, "empty scene map")
	node.free()
	return true
