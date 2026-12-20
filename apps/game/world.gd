extends Node2D

signal position_changed(position: Vector2i)
signal scene_selected(index: int, focus: bool)

const TILE := 32
const WIDTH := 15
const HEIGHT := 9
const SPAWN := Vector2i(1, 7)
const TILES := [
	"###############", "#....~~~~.....#", "#.^..~~~~..^..#", "#....~~~~.....#",
	"#.............#", "#...^.........#", "#.............#", "#......^......#",
	"###############",
]
const NODES := [
	Vector2i(3, 6), Vector2i(5, 6), Vector2i(7, 6), Vector2i(9, 6),
	Vector2i(11, 6), Vector2i(13, 6), Vector2i(13, 4), Vector2i(11, 4),
	Vector2i(9, 4), Vector2i(7, 4), Vector2i(5, 4), Vector2i(3, 4),
]
const DIRECTIONS := {
	"up": Vector2i(0, -1), "down": Vector2i(0, 1),
	"left": Vector2i(-1, 0), "right": Vector2i(1, 0),
}
const COLORS := {
	"bg": Color("172d36"), "grass": Color("244d47"), "grass_alt": Color("28594e"),
	"grass_mark": Color("3b7560"), "wall": Color("27394f"), "wall_light": Color("3a5063"),
	"water": Color("327c84"), "water_light": Color("62b9ad"), "rock": Color("657584"),
	"rock_dark": Color("1d293b"), "rock_light": Color("a6b5a8"), "path": Color("a78858"),
	"gold": Color("f8d37e"), "green": Color("76e2b4"), "blue": Color("92b8fa"),
	"red": Color("f8a37e"), "dark": Color("142335"), "white": Color("edf3e3"),
}

var position_tile := SPAWN
var scenes: Array = [{"type": "knowledge_card"}, {"type": "step_animation"}, {"type": "quiz"}]
var active := 0
var reduced_motion := false
var clock := 0.0
var bridge: JavaScriptObject


func _ready() -> void:
	set_process_input(true)
	if OS.has_feature("web") and Engine.has_singleton("JavaScriptBridge"):
		bridge = JavaScriptBridge.get_interface("window")
		var script := "window.crescentSend = (type, data = {}) => window.parent.postMessage({source:'crescent-godot', type, ...data}, window.location.origin); window.crescentCommands = []; window.crescentReceive = (event) => { if (event.source !== window.parent || event.origin !== window.location.origin || !event.data || event.data.source !== 'crescent-reader') return; window.crescentCommands.push(JSON.stringify(event.data)); }; window.addEventListener('message', window.crescentReceive); window.crescentSend('ready');"
		JavaScriptBridge.eval(script, true)
		reduced_motion = bool(JavaScriptBridge.eval("window.matchMedia('(prefers-reduced-motion: reduce)').matches", true))


func _process(delta: float) -> void:
	clock += delta
	if bridge:
		var raw = JavaScriptBridge.eval("window.crescentCommands.shift() || ''", true)
		while raw is String and not raw.is_empty():
			var command = JSON.parse_string(raw)
			if command is Dictionary:
				_apply_command(command)
			raw = JavaScriptBridge.eval("window.crescentCommands.shift() || ''", true)
	queue_redraw()


func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var tile := Vector2i(floori(event.position.x / TILE), floori(event.position.y / TILE))
		var index := node_at(tile)
		if index >= 0:
			select(index, true)
		return
	if not event.is_pressed() or event.is_echo():
		return
	for direction in DIRECTIONS:
		if event.is_action_pressed("move_" + direction):
			move(direction)
			return
	if event.is_action_pressed("interact"):
		enter()


func _apply_command(command: Dictionary) -> void:
	match command.get("type"):
		"state":
			var data = command.get("scenes")
			if data is Array:
				configure(data, int(command.get("active", 0)), command.get("position"), bool(command.get("reduced", false)))
		"move":
			move(str(command.get("direction", "")))
		"enter":
			enter()


func configure(data: Array, selected: int, position = null, reduced := false) -> void:
	scenes = data.slice(0, 12)
	active = selected
	reduced_motion = reduced
	if position is Dictionary and position.has("x") and position.has("y"):
		var candidate := Vector2i(int(position.x), int(position.y))
		if walkable(candidate):
			position_tile = candidate
	queue_redraw()


func walkable(tile: Vector2i) -> bool:
	if tile.x < 0 or tile.y < 0 or tile.x >= WIDTH or tile.y >= HEIGHT:
		return false
	var value = TILES[tile.y][tile.x]
	return value == "."


func node_at(tile: Vector2i) -> int:
	for index in mini(scenes.size(), NODES.size()):
		if NODES[index] == tile:
			return index
	return -1


func move(direction: String) -> bool:
	if not DIRECTIONS.has(direction):
		return false
	var target: Vector2i = position_tile + DIRECTIONS[direction]
	if not walkable(target):
		_send("blocked")
		return false
	position_tile = target
	position_changed.emit(position_tile)
	_send("move", {"x": position_tile.x, "y": position_tile.y})
	var index := node_at(position_tile)
	if index >= 0:
		select(index, false)
	return true


func enter() -> void:
	var index := node_at(position_tile)
	if index >= 0:
		select(index, true)
	else:
		_send("empty")


func select(index: int, focus: bool) -> void:
	if index < 0 or index >= scenes.size():
		return
	active = index
	scene_selected.emit(index, focus)
	_send("select", {"index": index, "focus": focus})


func _send(type: String, data: Dictionary = {}) -> void:
	if bridge:
		var payload := {"type": type}
		payload.merge(data)
		JavaScriptBridge.eval("window.crescentSend(%s, %s);" % [JSON.stringify(type), JSON.stringify(data)], true)


func _draw() -> void:
	draw_rect(Rect2(0, 0, WIDTH * TILE, HEIGHT * TILE), COLORS.bg)
	for y in HEIGHT:
		for x in WIDTH:
			_draw_tile(Vector2i(x, y), TILES[y][x])
	_draw_path()
	for index in mini(scenes.size(), NODES.size()):
		_draw_node(index)
	_draw_player()


func _rect(x: float, y: float, w: float, h: float, color: Color) -> void:
	draw_rect(Rect2(x, y, w, h), color)


func _draw_tile(tile: Vector2i, value: String) -> void:
	var x: int = tile.x * TILE
	var y: int = tile.y * TILE
	if value == "#":
		_rect(x, y, TILE, TILE, COLORS.wall)
		_rect(x + 2, y + 3, 28, 4, COLORS.wall_light)
		_rect(x + 5, y + 23, 22, 3, COLORS.wall_light)
		_rect(x + 1, y + 30, 30, 2, COLORS.bg)
	elif value == "~":
		_rect(x, y, TILE, TILE, COLORS.water)
		var shift := 0 if reduced_motion else int(clock * 3) % 4
		_rect(x + 3 + shift, y + 8, 14, 3, COLORS.water_light)
		_rect(x + 13 - shift, y + 21, 14, 3, COLORS.water_light)
	elif value == "^":
		_rect(x, y, TILE, TILE, COLORS.grass)
		_rect(x + 4, y + 7, 24, 20, COLORS.rock_dark)
		_rect(x + 6, y + 8, 18, 15, COLORS.rock)
		_rect(x + 10, y + 4, 10, 4, COLORS.rock)
		_rect(x + 8, y + 10, 7, 4, COLORS.rock_light)
	else:
		_rect(x, y, TILE, TILE, COLORS.grass_alt if (tile.x + tile.y) % 3 == 0 else COLORS.grass)
		_rect(x + 7, y + 19, 3, 3, COLORS.grass_mark)
		_rect(x + 22, y + 10, 3, 3, COLORS.grass_mark)
		if (tile.x * 7 + tile.y * 3) % 8 == 0:
			_rect(x + 16, y + 24, 2, 4, COLORS.green)
			_rect(x + 14, y + 25, 6, 2, COLORS.green)


func _draw_path() -> void:
	_rect(64, 206, 365, 6, COLORS.path.darkened(.22))
	_rect(64, 206, 365, 2, COLORS.path)
	_rect(64, 141, 365, 6, COLORS.path.darkened(.22))
	_rect(64, 141, 365, 2, COLORS.path)
	_rect(416, 142, 6, 70, COLORS.path.darkened(.22))
	_rect(416, 142, 2, 70, COLORS.path)


func _draw_node(index: int) -> void:
	var scene = scenes[index]
	if not scene is Dictionary:
		return
	var x: int = NODES[index].x * TILE + 16
	var y: int = NODES[index].y * TILE + 16
	var kind := str(scene.get("type", ""))
	var completed := bool(scene.get("completed", false))
	var locked := bool(scene.get("locked", false))
	var color: Color = COLORS.green if completed else COLORS.red if kind == "quiz" else COLORS.blue if kind == "step_animation" else COLORS.gold
	var pulse := 0.0 if reduced_motion or active == index else (sin(clock * 3 + index) + 1.0) * 2.0
	_rect(x - 15, y - 15, 30, 30, COLORS.dark)
	_rect(x - 13 - pulse, y - 15, 26 + pulse * 2, 2, color)
	_rect(x - 13 - pulse, y + 13, 26 + pulse * 2, 2, color)
	_rect(x - 15, y - 13, 2, 26, color)
	_rect(x + 13, y - 13, 2, 26, color)
	if active == index:
		_rect(x - 18, y - 18, 6, 3, COLORS.white)
		_rect(x + 12, y - 18, 6, 3, COLORS.white)
		_rect(x - 18, y + 15, 6, 3, COLORS.white)
		_rect(x + 12, y + 15, 6, 3, COLORS.white)
	if completed:
		_rect(x - 6, y, 3, 3, color)
		_rect(x - 3, y + 3, 3, 3, color)
		_rect(x, y, 3, 3, color)
		_rect(x + 3, y - 3, 3, 3, color)
	elif locked:
		_rect(x - 2, y - 6, 4, 8, color)
		_rect(x - 2, y + 5, 4, 3, color)
	elif kind == "quiz":
		_rect(x - 5, y - 7, 10, 3, color)
		_rect(x + 2, y - 4, 3, 4, color)
		_rect(x - 1, y, 3, 3, color)
		_rect(x - 1, y + 5, 3, 3, color)
	elif kind == "step_animation":
		_rect(x - 7, y - 4, 3, 7, color)
		_rect(x - 4, y - 7, 8, 3, color)
		_rect(x + 4, y - 4, 3, 7, color)
		_rect(x - 4, y + 4, 8, 3, color)
	else:
		_rect(x - 2, y - 7, 4, 3, color)
		_rect(x - 5, y - 4, 10, 8, color)
		_rect(x - 2, y + 4, 4, 3, color)
		_rect(x - 2, y - 3, 4, 6, COLORS.dark)


func _draw_player() -> void:
	var x := position_tile.x * TILE + 16
	var y := position_tile.y * TILE + 14
	_rect(x - 7, y + 12, 14, 3, COLORS.dark)
	_rect(x - 5, y - 11, 10, 3, COLORS.gold)
	_rect(x - 7, y - 8, 14, 9, COLORS.gold)
	_rect(x - 5, y - 5, 10, 6, COLORS.white)
	_rect(x - 3, y - 3, 2, 2, COLORS.dark)
	_rect(x + 2, y - 3, 2, 2, COLORS.dark)
	_rect(x - 6, y + 2, 12, 7, COLORS.blue)
	_rect(x - 8, y + 3, 3, 5, COLORS.gold)
	_rect(x + 5, y + 3, 3, 5, COLORS.gold)
	_rect(x - 5, y + 9, 4, 4, COLORS.dark)
	_rect(x + 1, y + 9, 4, 4, COLORS.dark)
