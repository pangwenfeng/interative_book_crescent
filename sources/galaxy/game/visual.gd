extends Control

const GOLD := Color("ffcf83")
const MINT := Color("85f9e8")
const SKY := Color("09152c")
const CENTER := Vector2(240, 263)
const APERTURE := 155.0
const STARS := [Vector2(134, 232), Vector2(269, 202), Vector2(337, 316)]
const MOVED := Vector2(209, 295)
const SHIFT := Vector2(33, -30)
const ART := ["observatory", "workshop", "night", "archive"]
const Fit = preload("res://systems/orbit_fit.gd")
enum Opening { STREET, CAROLINE, ASSIGNMENT, DONE }
enum Beat { NONE, WORKSHOP, CLOUDS, COURIER, EPILOGUE }
var font := preload("res://assets/noto-sc.ttf")
var backdrop: TextureRect
var scene := -1
var lens := 0
var night := 0
var aligned := false
var marked := false
var orbit_step := 0
var eccentricity := Fit.INITIAL
var finished := false
var phase := 0.0
var elapsed := 2.0
var aim := SHIFT
var character: Texture2D
var letter := 0
var opening := Opening.DONE
var beat := Beat.NONE


func show_view(index: int, magnification: int, date: int, registered: bool, found: bool, fit_step: int, e: int, pointing: Vector2, solved: bool, round_index: int, opening_beat: Opening, story_beat: Beat) -> void:
	if index != scene or magnification != lens or date != night or solved != finished or round_index != letter or opening_beat != opening or story_beat != beat:
		elapsed = 0.0 if is_processing() else 2.0
	if index != scene:
		if backdrop:
			backdrop.queue_free()
		scene = index
		var packed: PackedScene = load("res://scenes/%s.tscn" % ART[index])
		backdrop = packed.instantiate()
		backdrop.show_behind_parent = true
		add_child(backdrop)
	lens = magnification
	night = date
	aligned = registered
	marked = found
	orbit_step = fit_step
	eccentricity = e
	finished = solved
	letter = round_index
	opening = opening_beat
	beat = story_beat
	aim = pointing
	character = null
	if scene == 1 and marked:
		character = preload("res://assets/herschel.svg")
	elif scene == 3 and letter == 2:
		character = preload("res://assets/reviewer.svg")
	elif scene == 0 and (marked or opening == Opening.CAROLINE):
		character = preload("res://assets/caroline.svg")
	queue_redraw()


func _ready() -> void:
	set_process(DisplayServer.get_name() != "headless" and not (OS.has_feature("web") and JavaScriptBridge.eval("matchMedia('(prefers-reduced-motion: reduce)').matches")))


func _process(delta: float) -> void:
	phase += delta
	elapsed += delta
	queue_redraw()


func _ring(p: Vector2, radius: float, color: Color, width := 1.0) -> void:
	draw_arc(p, radius, 0, TAU, 128, color, width, true)


func _caption(text: String, y: int, color := GOLD) -> void:
	draw_string(font, Vector2(0, y), text, HORIZONTAL_ALIGNMENT_CENTER, 480, 18, color)


func _star(p: Vector2, r: float, color: Color) -> void:
	for i in range(5, 0, -1):
		draw_circle(p, r * i, Color(color, .035 * (6 - i)), true, -1, true)
	for axis in [Vector2.RIGHT, Vector2.DOWN]:
		draw_line(p - axis * r * 2.4, p + axis * r * 2.4, Color(color, .72), 1.3, true)
	draw_circle(p, r, color, true, -1, true)
	draw_circle(p, r * .5, Color.WHITE, true, -1, true)


func _draw() -> void:
	_draw_view()
	if elapsed < 0.42:
		draw_rect(Rect2(0, 0, 480, 540), Color(.025, .045, .09, 0.65 * (1 - elapsed / 0.42)))


func _draw_view() -> void:
	if beat != Beat.NONE:
		_cutscene()
		return
	if opening == Opening.STREET:
		_street()
		return
	if opening == Opening.ASSIGNMENT:
		_notebook()
		return
	if scene == 2 and night:
		_finder()
		return
	if character:
		_portrait()
		return
	draw_rect(Rect2(0, 0, 480, 540), Color("060f22a0"))
	draw_circle(CENTER, 221, Color("060c1be6"))
	for pair in [[215, "854c32", 7], [217, "ffd78c", 2], [210, "cc9658", 2], [193, "fcce83", 2]]:
		_ring(CENTER, pair[0], Color(pair[1]), pair[2])
	for i in 120:
		var d := Vector2.from_angle(i * TAU / 120)
		draw_line(CENTER + d * 196, CENTER + d * (208 if i % 5 == 0 else 201), GOLD, 1.2, true)
	draw_circle(CENTER, 191, SKY)
	for i in 44:
		draw_circle(CENTER, 190 - i * 3, Color(.12, .36, .56, .018))
	var rng := RandomNumberGenerator.new()
	rng.seed = 17810313
	for i in 270:
		var p := CENTER + Vector2.from_angle(rng.randf() * TAU) * sqrt(rng.randf()) * 187
		draw_circle(p, rng.randf_range(.35, 1.45), Color(.78, .88, 1, .55 + .28 * sin(i + phase * 1.6)), true, -1, true)
	if finished:
		_planet()
	elif scene == 0 or scene == 2 or (scene == 3 and letter == 0):
		_chart()
	elif scene == 1:
		_lenses()
	elif letter == 1:
		_orbits()
	else:
		_notebook()


func _cutscene() -> void:
	var arrival := smoothstep(0.0, 1.0, elapsed)
	match beat:
		Beat.WORKSHOP:
			draw_rect(Rect2(0, 0, 480, 540), Color("0b122777"))
			var lamp := Vector2(280 - 133 * arrival, 298)
			for i in range(15, 0, -1):
				draw_circle(lamp, i * 11.0, Color(1, .62, .25, .035))
			draw_rect(Rect2(lamp + Vector2(-12, 12), Vector2(24, 7)), GOLD)
			draw_line(lamp + Vector2(0, 12), lamp, GOLD, 2, true)
			draw_circle(lamp + Vector2(0, -6), 5, Color("fff1cd"), true, -1, true)
			_ring(Vector2(315, 264), 41, Color("c5f7ec"), 3)
			draw_line(Vector2(285, 275), Vector2(326, 238), Color(MINT, arrival), 3, true)
			_caption("第二幕    /    借一点天光", 504)
		Beat.CLOUDS:
			draw_rect(Rect2(0, 0, 480, 540), Color("0b122746"))
			_star(Vector2(143, 164), 5, MINT)
			_star(Vector2(345, 215), 5, MINT)
			for band in 3:
				for i in 9:
					var p := Vector2(-85 + i * 77 + arrival * 570, 149 + band * 55 + sin(i * 1.3) * 23)
					draw_circle(p, 65 - band * 7, Color("405370d9"), true, -1, true)
			_caption("第三幕    /    云散之后", 504)
		Beat.COURIER:
			draw_rect(Rect2(0, 0, 480, 540), Color("0b12279a"))
			var paper := Rect2(78, 254 - arrival * 106, 324, 212)
			draw_rect(Rect2(paper.position + Vector2(8, 10), paper.size), Color("040a169e"))
			draw_rect(paper, Color("ecd09e"))
			draw_line(paper.position, paper.position + Vector2(162, 105), Color("9e744a"), 2, true)
			draw_line(paper.position + Vector2(324, 0), paper.position + Vector2(162, 105), Color("9e744a"), 2, true)
			draw_circle(paper.position + Vector2(162, 105), 25, Color("843f39"), true, -1, true)
			draw_string(font, paper.position + Vector2(149, 118), "？", HORIZONTAL_ALIGNMENT_LEFT, -1, 29, GOLD)
			_caption("第四幕    /    来信", 504)
		Beat.EPILOGUE:
			_notebook(true, arrival)


func _street() -> void:
	for row in 90:
		draw_rect(Rect2(0, row * 6, 480, 6), Color("080e20").lerp(Color("384763"), row / 90.0))
	for i in 66:
		var point := Vector2((i * 137) % 480, 22 + (i * 83) % 254)
		draw_circle(point, 0.65 + (i % 5) * .21, Color(.79, .9, 1, .5 + .17 * sin(phase + i)), true, -1, true)
	for i in 8:
		var x := float(i * 67 - 21)
		var roof := float(258 + (i * 47) % 62)
		var stone := Color("171d30") if i % 2 else Color("20263a")
		var left := maxf(x, 0)
		var right := minf(x + 76, 480)
		draw_colored_polygon(PackedVector2Array([Vector2(left, roof + 23), Vector2(minf(x + 36, right), roof), Vector2(right, roof + 22), Vector2(right, 451), Vector2(left, 451)]), stone)
		draw_rect(Rect2(x + 15, roof - 12, 8, 28), stone)
		for floor_index in 3:
			for column in [19, 43]:
				var origin := Vector2(x + column, roof + 47 + floor_index * 44)
				if origin.x >= 0 and origin.x + 12 <= 480:
					draw_rect(Rect2(origin, Vector2(12, 23)), SKY)
	var window := Rect2(325, 306, 18, 30)
	for i in range(24, 0, -1):
		draw_circle(window.get_center(), 17 + i * 4, Color(1, .6, .18, .012))
	draw_rect(window, GOLD)
	draw_line(Vector2(334, 306), Vector2(334, 336), Color("7b4630"), 2)
	draw_line(Vector2(325, 320), Vector2(343, 320), Color("7b4630"), 2)
	draw_rect(Rect2(0, 450, 480, 90), Color("0a1222"))
	for i in 9:
		var y := 452 + i * (i + 1)
		draw_line(Vector2(0, y), Vector2(480, y), Color("2b3549"), 1)
	_caption("英格兰巴斯    /    1781 年 3 月 13 日", 511)


func _notebook(signed_page := false, ink := 1.0) -> void:
	draw_rect(Rect2(0, 0, 480, 540), Color("060d1dbb"))
	draw_rect(Rect2(44, 87, 404, 382), Color("040a16a8"))
	draw_rect(Rect2(37, 76, 406, 380), Color("674531"))
	draw_rect(Rect2(47, 87, 386, 356), Color("d2ab76"))
	draw_rect(Rect2(53, 89, 374, 345), Color("f5d9a4"))
	draw_line(Vector2(240, 89), Vector2(240, 434), Color("a8784d"), 3, true)
	for x in [68, 255]:
		for i in 9:
			var y := 183 + i * 23
			draw_line(Vector2(x, y), Vector2(x + 156, y), Color("be9665"), 1, true)
	_ring(Vector2(146, 276), 49, Color("815d45"))
	_ring(Vector2(146, 276), 36, Color("aa8354"))
	for p in [Vector2(122, 250), Vector2(161, 265), Vector2(153, 305)]:
		draw_circle(p, 3.5, Color("865537"), true, -1, true)
	_caption("巴斯观测册", 139, Color("553528"))
	draw_string(font, Vector2(260, 211), "卷宗：天王星" if signed_page else "日期：3 月 13 日", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color("553528"))
	draw_string(font, Vector2(260, 258), "报告已签署" if signed_page else "记录：", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(Color("553528"), ink))
	_caption("最后一笔，留给后来的人" if signed_page else "留待你写下第一笔", 511)


func _portrait() -> void:
	var speaker := "卡洛琳    /    观测日志" if scene == 0 else "赫歇耳    /    工坊" if scene == 1 else "审查员    /    归档室"
	draw_rect(Rect2(0, 0, 480, 540), Color("07132755"))
	for i in 32:
		draw_circle(Vector2(240, 221), 216 - 4 * i, Color(1, .64, .24, .012))
	_ring(Vector2(240, 222), 164, Color("ffcf8399"), 1.5)
	_ring(Vector2(240, 222), 172, Color("ffcf8366"))
	var bounds := character.get_size()
	var size_px := bounds * minf(350 / bounds.x, 390 / bounds.y)
	draw_texture_rect(character, Rect2(Vector2(240 - size_px.x / 2, 464 - size_px.y), size_px), false)
	draw_rect(Rect2(0, 464, 480, 76), Color("09152cf5"))
	draw_line(Vector2(0, 464), Vector2(480, 464), GOLD, 2)
	_caption(speaker, 508)


func _finder() -> void:
	draw_rect(Rect2(0, 0, 480, 540), Color("071224e8"))
	for i in 150:
		var p := Vector2(16 + (i * 101) % 448, 54 + (i * 73) % 416)
		draw_circle(p, .55 + i % 4 * .21, Color("acbdd68f"), true, -1, true)
	var center := CENTER + aim
	for r in [APERTURE - 3, APERTURE + 4, APERTURE + 10]:
		_ring(center, r, Color("956039") if r == APERTURE + 4 else GOLD, 3)
	draw_line(center + Vector2(0, APERTURE + 12), center + Vector2(0, APERTURE + 32), GOLD, 9, true)
	for i in 3:
		var star: Vector2 = MOVED if i == 1 else STARS[i]
		var cross: Vector2 = STARS[i] + aim
		_ring(cross, 15, GOLD, 2)
		if i != 1:
			draw_line(cross, star, Color("ffcf8380"), 1, true)
		_star(star, 5, MINT)
		draw_string(font, star + Vector2(-9, -22), ["A", "B", "C"][i], HORIZONTAL_ALIGNMENT_CENTER, 18, 21, Color.WHITE)
	if marked:
		draw_dashed_line(STARS[1], MOVED, MINT, 2, 6, true, true)
		_ring(MOVED, 23, MINT, 2)
	_caption("复测    /    参考星已对齐" if aligned else "复测    /    移动镜筒", 31)
	_caption("A、C 与金圈重合    ·    对比 B 的位置" if aligned else "金圈随镜筒移动    ·    星点留在原位", 516, MINT)


func _chart() -> void:
	_caption("巴斯    /    1781 年 3 月 13 日" if scene == 0 else ("数日后    /    复测" if night else "3 月 13 日    /    初测"), 31)
	for i in 3:
		var old: Vector2 = STARS[i]
		var p := MOVED if scene != 0 and night and i == 1 else old
		if scene != 0 or i != 1:
			_ring(old, 15, GOLD, 2)
		_star(p, 5.0, MINT)
		draw_string(font, p + Vector2(-9, -22), ["A", "B", "C"][i], HORIZONTAL_ALIGNMENT_CENTER, 18, 21, Color.WHITE)
	if marked:
		if scene != 0 and night:
			draw_dashed_line(STARS[1], MOVED, MINT, 2, 6, true, true)
		_ring(MOVED if scene != 0 and night else STARS[1], 23, MINT, 2)
	_caption("金圈：星图记录     亮点：今晚的天空" if scene == 0 else "金圈：初测位置     亮点：当前视野", 516, MINT)


func _lenses() -> void:
	_caption("双目对照    /    %d 倍" % [227, 460, 932][lens], 31)
	draw_line(Vector2(240, 88), Vector2(240, 437), Color("678698"), 1)
	for x in [148, 332]:
		_ring(Vector2(x, 263), 78, Color("6997a5"))
		draw_string(font, Vector2(x - 70, 385), "参考恒星" if x == 148 else "目标 B", HORIZONTAL_ALIGNMENT_CENTER, 140, 19, MINT)
	_star(Vector2(148, 263), 5, GOLD)
	if lens == 0:
		_star(Vector2(332, 263), 6, MINT)
	else:
		var r := 17 if lens == 1 else 34
		draw_circle(Vector2(332, 263), r, MINT, true, -1, true)
		_ring(Vector2(332, 263), r + 2, Color("85f9e866"), 3)
	_caption("同一倍率下的模拟视野", 516, MINT)


func _orbits() -> void:
	_caption("归档室    /    日心轨道练习", 31)
	if orbit_step >= 1:
		for i in 8:
			var ray := Vector2.from_angle(i * TAU / 8)
			draw_line(CENTER, CENTER + ray * 181, Color("32536c"), 1, true)
	if orbit_step == 2:
		var path := PackedVector2Array()
		for i in 129:
			var angle := i * TAU / 128
			path.append(CENTER + Vector2.from_angle(angle) * Fit.radius(angle, eccentricity))
		draw_polyline(path, GOLD, 2, true)
	for observation in Fit.OBSERVATIONS:
		var angle := deg_to_rad(observation[0])
		var ray := Vector2.from_angle(angle)
		var p := CENTER + ray * float(observation[1])
		if orbit_step == 2:
			draw_line(p, CENTER + ray * Fit.radius(angle, eccentricity), Color("ffab82"), 2, true)
		draw_circle(p, 5, MINT, true, -1, true)
		if orbit_step == 1 and observation[0] in [0, 180]:
			var label := "近 95" if observation[0] == 0 else "远 105"
			draw_string(font, p + Vector2(-24, -14), label, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, MINT)
	_star(CENTER, 7, GOLD)
	_caption("青点：示意观测    金线：当前预测" if orbit_step == 2 else "青点：换算后的示意观测（非实测）", 516, MINT)


func _planet() -> void:
	_caption("第七颗行星    /    天王星", 31)
	for i in 20:
		draw_circle(CENTER, 150 - i * 2, Color(.2, .85, .95, .018))
	for i in 100:
		draw_circle(CENTER + Vector2(-.43, -.46) * i, 109 - i, Color("155083").lerp(Color("caffef"), sqrt(i / 100.0)), true, -1, true)
	_ring(CENTER, 109, MINT, 2)
	draw_rect(Rect2(99, 421, 282, 58), Color("0b2136"))
	draw_rect(Rect2(99, 421, 282, 58), MINT, false, 2)
	draw_string(font, Vector2(99, 461), "全篇完", HORIZONTAL_ALIGNMENT_CENTER, 282, 29, MINT)
	_caption("观测档案已归档    ·    天体想象图", 516, MINT)
