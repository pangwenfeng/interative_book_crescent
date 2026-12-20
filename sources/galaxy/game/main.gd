extends Control

const Visual = preload("res://visual.gd")
const Fit = preload("res://systems/orbit_fit.gd")
const SAVE := "user://galaxy-progress.json"
const TITLES := ["巴斯观测室", "赫歇耳工坊", "夜空复测", "归档室"]
const GUESSES := ["恒星", "彗星", "新行星", "暂不判断"]
const GOLD := Color("ffd28b")
const MINT := Color("8eead8")
const INK := Color("0b1729")
const MAX_HISTORY := 24

const Opening = Visual.Opening
const Beat = Visual.Beat

var rules := GalaxyRules.new()
var data: Dictionary
var scene := 0
var opening := Opening.STREET
var found := false
var hypothesis := ""
var lens := 0
var night := 0
var aligned := false
var beat := Beat.NONE
var orbit_step := 0
var eccentricity := Fit.INITIAL
var aim := Visual.SHIFT
var final_first := ""
var final_second := ""
var feedback := ""
var panel := ""
var storage_warning := ""
var visual := Visual.new()
var story := Control.new()
var font := preload("res://assets/noto-sc.ttf")
var buttons: Array[Button] = []
var history: Array[Dictionary] = []
var previous_button: Button
var cursor := 0
var dragging := false
var drag_start := Vector2.ZERO
var drag_aim := Vector2.ZERO
var archive_id := ""


func _ready() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string("res://content/evidence.json"))
	_restore()
	visual.size = Vector2(480, 540)
	add_child(visual)
	story.size = Vector2(480, 540)
	add_child(story)
	get_window().size_changed.connect(_layout)
	_layout()
	_refresh()
	_send("ready")


func _layout() -> void:
	var screen := get_window()
	var narrow := screen.size.x < screen.size.y
	var target := Vector2i(480, 1080) if narrow else Vector2i(960, 540)
	story.position = Vector2(0, 540) if narrow else Vector2(480, 0)
	if screen.content_scale_size != target:
		screen.content_scale_size = target


func _label(value: String, y: int, px: int, color: Color, width := 424) -> Label:
	var label := Label.new()
	label.position = Vector2(28, y)
	label.size = Vector2(width, 0)
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", px)
	label.add_theme_color_override("font_color", color)
	story.add_child(label)
	return label


func _button(text: String, callback: Callable, rect: Rect2, primary := false, disabled := false, track_history := true) -> Button:
	var button := Button.new()
	button.position = rect.position
	button.size = rect.size
	button.text = text
	button.disabled = disabled
	button.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	button.add_theme_font_override("font", font)
	button.add_theme_font_size_override("font_size", 19 if rect.size.x > 200 else 16)
	for state in ["normal", "hover", "pressed", "focus"]:
		var box := StyleBoxFlat.new()
		box.set_corner_radius_all(9)
		box.bg_color = GOLD if primary else Color("19354b")
		box.border_color = Color("446582")
		box.set_border_width_all(1)
		if state == "focus":
			box.bg_color = Color.TRANSPARENT
			box.border_color = MINT
			box.set_border_width_all(3)
			box.set_expand_margin_all(3)
		elif state != "normal":
			box.bg_color = Color("ffe7bb") if primary else Color("285371")
		button.add_theme_stylebox_override(state, box)
		button.add_theme_color_override("font_" + state + "_color", INK if primary else Color.WHITE)
	button.add_theme_color_override("font_color", INK if primary else Color.WHITE)
	button.pressed.connect(_perform_action.bind(callback, track_history))
	story.add_child(button)
	buttons.append(button)
	return button


func _choice(text: String, callback: Callable, primary := false, track_history := true) -> void:
	_button(text, callback, Rect2(28, 282 + 61 * buttons.size(), 424, 51), primary, false, track_history)


func _snapshot() -> Dictionary:
	return {
		"scene":scene, "opening":opening, "briefing":not hypothesis.is_empty(), "workshop":scene >= 1,
		"found":found, "hypothesis":hypothesis, "lens":lens, "night":night, "aligned":aligned,
		"aim":[aim.x, aim.y], "beat":beat, "orbit_step":orbit_step, "eccentricity":eccentricity,
		"evidence":rules.evidence_ids, "round":rules.round_index, "finished":rules.finished,
		"first":final_first, "second":final_second, "panel":panel, "feedback":feedback,
	}


func _history_key(snapshot: Dictionary) -> String:
	var key := snapshot.duplicate(true)
	key.erase("feedback")
	return JSON.stringify(key)


func _perform_action(callback: Callable, track_history := true) -> void:
	var previous := _snapshot()
	callback.call()
	if not track_history or _history_key(previous) == _history_key(_snapshot()):
		return
	history.append(previous)
	if history.size() > MAX_HISTORY:
		history.pop_front()
	if is_instance_valid(previous_button):
		previous_button.disabled = false
	_save()


func _go_back() -> void:
	if history.is_empty():
		return
	var previous: Dictionary = history.pop_back()
	_restore_snapshot(previous)
	_refresh()
	_save()


func _restart_or_cancel() -> void:
	if panel == "restart":
		_go_back()
	else:
		_page("restart")


func _tell(title: String, body: String, tip := "") -> void:
	_label(title, 76, 27, GOLD)
	var text := _label(body, 124, 20, Color("e8eff7"))
	_label(feedback if feedback else tip, maxi(214, ceili(text.position.y + text.get_minimum_size().y) + 8), 17, Color("ffbc91") if feedback else MINT)


func _refresh() -> void:
	for item in story.get_children():
		story.remove_child(item)
		item.queue_free()
	buttons.clear()
	cursor = 0
	dragging = false
	var marked := found if scene == 0 else rules.has("E1") if scene == 1 else rules.has("E2")
	var in_opening := opening != Opening.DONE
	var viewed_beat := beat if not panel else Beat.NONE
	visual.show_view(scene, lens, night, aligned, marked, orbit_step, eccentricity, aim, rules.finished, rules.round_index, opening, viewed_beat)
	_label("终幕   ·   巴斯观测册" if rules.finished else "序章   ·   巴斯，1781 年" if in_opening else "%02d / 04   ·   %s" % [scene + 1, TITLES[scene]], 23, 18, MINT, 154)
	if panel:
		_journal()
	elif beat != Beat.NONE:
		_interlude()
	elif in_opening:
		_prologue()
	elif scene == 0:
		_observatory()
	elif scene == 1:
		_workshop()
	elif scene == 2:
		_sky()
	else:
		_archive()
	previous_button = _button("上一页", _go_back, Rect2(190, 14, 74, 44), false, history.is_empty(), false)
	_button("手记" if not panel else "返回", _toggle, Rect2(271, 14, 78, 44))
	_button("取消重开" if panel == "restart" else "重新开始", _restart_or_cancel, Rect2(356, 14, 96, 44), false, false, panel != "restart")
	if storage_warning:
		_label(storage_warning, 519, 14, GOLD)
	buttons[0].grab_focus()
	_send("state")


func _advance(note := "") -> void:
	feedback = note
	_save()
	_refresh()


func _retry(note: String) -> void:
	feedback = note
	_refresh()


func _prologue() -> void:
	match opening:
		Opening.STREET:
			_tell("窗里还亮着灯", "1781 年 3 月 13 日，英格兰巴斯。\n你原本只是来送一份抄好的星表。街上已经熄灯，卡洛琳却从窗边叫住了你。", "你是她今晚的见习记录员。")
			_choice("进屋，问卡洛琳出了什么事", _next_opening, true)
		Opening.CAROLINE:
			_tell("别急着收起那张图", "卡洛琳把旧星图铺在桌上：“我哥哥赫歇耳在望远镜里看见一个亮点，但在这张图上找不到。是我们认错了位置，还是星表漏了一笔？”")
			_choice("接过她递来的空白观测册", _next_opening, true)
		Opening.ASSIGNMENT:
			_mission(true)


func _mission(accepting: bool) -> void:
	_label("任务书 · 查清陌生亮点", 76, 27, GOLD)
	_label("别急着给它命名。你要留下别人也能复查的观测记录。", 124, 20, Color("e8eff7"))
	_label("01   对照旧星图，找到没登记的亮点。\n02   换镜片、隔夜复测，记下外形和位置。\n03   回信答疑，用两条证据签署结案报告。", 203, 18, MINT)
	_button("打开望远镜，开始第一次核对" if accepting else "返回当前调查", _next_opening if accepting else _page.bind(""), Rect2(28, 340, 424, 51), true)


func _next_opening() -> void:
	opening += 1
	_advance()


func _observatory() -> void:
	if not found:
		_tell("第一项任务 · 核对星图", "金圈是旧星表上的位置，亮点是今晚望远镜里看见的东西。先找出那个没有金圈的亮点，把它记到册子里。", "点镜中的亮点，或选下方对应字母。")
		_stars()
	elif not hypothesis:
		_tell("给这颗星留一行空白", "卡洛琳：对，B 没有金圈。也许是漏记的恒星，也许是个过客。你想在日志上先写什么？", "这是猜想，不计对错。结案时再翻回来。")
		for guess in GUESSES:
			_choice(guess, _guess.bind(guess))
	else:
		_tell("第一笔：" + hypothesis, "赫歇耳：先别用墨水。若它跟普通恒星一样，换上高倍镜后，两者应该都像一个亮点。", "去工坊，把 B 和一颗已知恒星放在一起比较。")
		_choice("去工坊试镜", _go.bind(1), true)
		_choice("修改日志里的猜想", _guess.bind(""))


func _guess(value: String) -> void:
	hypothesis = value
	_advance()


func _go(index: int) -> void:
	scene = index
	beat = [Beat.NONE, Beat.WORKSHOP, Beat.CLOUDS, Beat.COURIER][index]
	_advance()


func _interlude() -> void:
	match beat:
		Beat.WORKSHOP:
			_tell("借一点天光", "赫歇耳把油灯推远，用袖口擦净镜片。窗外那个亮点还没落下。他让出镜前的位置，把换镜的活交给了你。")
			_choice("坐到镜前，接过镜片", _leave_interlude, true)
		Beat.CLOUDS:
			_tell("等云过去", "第一夜，你用来描星位的墨还没干。接下来几晚，卡洛琳每次开窗都只看见云。直到这一夜，屋脊上方终于露出两颗熟悉的星。")
			_choice("抬起镜筒，寻找 A 和 C", _leave_interlude, true)
		Beat.COURIER:
			_tell("门缝里的一封信", "有人把折好的信塞进门缝。写信的人不是来贺喜的：他在你寄去的星图边上画了个问号。卡洛琳拿起外套，陪你带上原图去见他。")
			_choice("把两夜的星图摊到归档桌上", _leave_interlude, true)
		Beat.EPILOGUE:
			_tell("留给下一位记录员", "卡洛琳望着你署名的那一页：“以后再有人看见这个亮点，就不用只凭运气了。”你把笔搁在窗边，把观测册留给下一位记录员。")
			_choice("合上观测册", _leave_interlude, true)


func _leave_interlude() -> void:
	beat = Beat.NONE
	_advance()


func _stars() -> void:
	for i in 3:
		_choice(("核对亮点 " if scene == 0 else "标记移动的亮点 ") + ["A", "B", "C"][i], _pick.bind(i))


func _pick(index: int) -> void:
	if index != 1:
		_retry("这个亮点正落在金圈里，位置与记录吻合。再看看另外两个。")
	elif scene == 0:
		found = true
		_advance()
	else:
		_record("E2")


func _workshop() -> void:
	if rules.has("E1"):
		_tell("日志一 · 一枚小圆盘", "赫歇耳：我也看见了圆面！但只看形状还不够。若它在附近运行，过几夜再看，位置可能会变。", "把今晚的星位描在透明纸上，留作对照。")
		_choice("描下星位，等待下一个晴夜", _go.bind(2), true)
	elif lens == 0:
		_tell("两点几乎分不清", "赫歇耳：现在是 227 倍。左边是已知恒星，右边是 B。试着提高倍率，盯住两边的边缘。", "换镜片会同时放大两边的视野。")
		_choice("换上 460 倍镜片", _magnify.bind(1), true)
		_choice("直接试 932 倍", _magnify.bind(2))
	else:
		_tell("镜片下浮出一圈边缘", "你把眼睛从参考恒星移到 B。左边仍像针尖，右边却有一圈可以描下的边缘。赫歇耳按住纸角，等你把它画完。", "圆面值得追踪，但仅凭它还不能断定是什么。")
		_choice("描下 B 的圆面，夹进日志", _record.bind("E1"), true)
		_choice("再放大到 932 倍" if lens == 1 else "退回 460 倍比较", _magnify.bind(3 - lens))
		_choice("换回最初的 227 倍", _magnify.bind(0))


func _magnify(value: int) -> void:
	lens = value
	_advance()


func _record(id: String) -> void:
	if not rules.collect(id):
		_retry("尚缺圆面或位移记录，请先完成两次观测。")
		return
	if id in ["E5", "E6"]:
		archive_id = id
	_advance()


func _sky() -> void:
	if rules.has("E2"):
		_tell("日志二 · 它真的动了", "卡洛琳：A 和 C 都没变，B 却移开了。赫歇耳先把它当作彗星，归档室却寄来了一封质疑信。", "补记：没有看见长尾，但这不足以排除彗星。" if rules.has("E3") else "信里问：会不会只是我们把图画歪了？")
		_choice("带上两张星图，去见写信的人", _go.bind(3), true)
		if not rules.has("E3"):
			_choice("补记：没有看到彗尾", _record.bind("E3"))
	elif not night:
		_tell("数日后，云终于散了", "卡洛琳把第一夜的星图装在寻星框上。图上 A 和 C 的金圈会随镜筒一起转；拿它们做路标，就能找回第一夜的方向。", "换到今晚的天空，准备校准镜筒。")
		_choice("举起望远镜，开始复测", _later, true)
	elif not aligned:
		_tell("镜筒偏了，不是星星跑了", "扶住镜筒，让 A 和 C 的金圈各自套住亮点。夜空不会随镜筒移动；只有对好两颗参考星，才能比较 B。", "拖动左侧镜筒，或用下方按钮微调。")
		_button("镜筒向左", _nudge.bind(Vector2(-11, 0)), Rect2(28, 282, 201, 51))
		_button("镜筒向右", _nudge.bind(Vector2(11, 0)), Rect2(243, 282, 209, 51))
		_button("镜筒向上", _nudge.bind(Vector2(0, -10)), Rect2(28, 343, 201, 51))
		_button("镜筒向下", _nudge.bind(Vector2(0, 10)), Rect2(243, 343, 209, 51))
		_label("镜筒偏移：横向 %+.0f，纵向 %+.0f   ·   靠近零点即可对齐" % [aim.x, aim.y], 419, 16, MINT)
	else:
		_tell("找出离开原位的星", "卡洛琳：两张图已经对齐。请你在这份报告上标出偏离金圈的亮点。", "点镜中的亮点，或选下方对应字母。")
		_stars()
		_choice("重看三月十三日底图", _earlier)


func _later() -> void:
	night = 1
	aim = Visual.SHIFT
	_advance()


func _earlier() -> void:
	night = 0
	aligned = false
	aim = Visual.SHIFT
	_advance()


func _nudge(delta: Vector2) -> void:
	var focused := buttons.find(get_viewport().gui_get_focus_owner())
	_aim_at(aim + delta)
	if not aligned and focused >= 0:
		cursor = focused
		buttons[cursor].grab_focus()


func _aim_at(position: Vector2) -> void:
	aim = position.limit_length(66)
	aligned = aim.length() <= 8
	if aligned:
		aim = Vector2.ZERO
	_advance()


func _archive() -> void:
	if rules.finished:
		_tell("调查结束 · 天王星，入册", "第一夜，你写下的猜想是「%s」。多夜观测与轨道推算，让这颗亮点最终被认作行星，也让已知太阳系伸得更远。" % hypothesis, "报告已签署：%s ＋ %s" % [data[final_first].title, data[final_second].title])
		_choice("翻看调查手记", _toggle, true)
		_choice("保留观测，重做归档", _reset)
		_choice("从第一夜重新开始", _page.bind("restart"))
	elif rules.round_index == 0:
		_tell("桌上那道问号", "审查员指着第二张星图：“若只是镜筒偏了呢？”你叠好两夜的记录，示意他先看重合的 A 和 C。他顺着你画的线，找到了 B 的两个位置。")
		_choice("把两夜星图钉在一起，附上位移记录", _answer.bind("E2", "same_reference"), true)
	elif rules.round_index == 1:
		_orbit_desk()
	elif rules.round_index == 2:
		if not rules.has("E5") and not rules.has("E6"):
			_tell("书架上还有一条线索", "审查员收起细长的轨道草图，取下一本积灰的星表：“有人早就见过这个亮点。”卡洛琳从另一侧抽出巡天日志。你想翻开哪一本？")
			_choice("翻阅 1690 年以来的旧星表", _record.bind("E5"))
			_choice("查赫歇耳的巡天方法", _record.bind("E6"))
		else:
			var id := archive_id if archive_id else "E5" if rules.has("E5") else "E6"
			_tell("给旧记录添一条索引" if id == "E5" else "摊开巡天日志", "卡洛琳把日志翻到你留下第一笔的那页。\n" + str(data[id].summary))
			_choice("把旧星表的出处抄进报告" if id == "E5" else "把继续追踪的做法抄进报告", _answer.bind(id, "seen_not_recognized" if id == "E5" else "systematic_survey"), true)
			if not rules.has("E6" if id == "E5" else "E5"):
				_choice("补读另一份档案", _record.bind("E6" if id == "E5" else "E5"))
	else:
		_ending()


func _orbit_desk() -> void:
	match orbit_step:
		0:
			_tell("几个月寄来的一叠纸", "两夜只能确认它在动。真正的推算会结合各夜地球的位置、观测方向和太阳引力，反复试算，寻找最贴近多次观测的轨道。", "青点是已换算到日心坐标的教学样本，不是历史实测。")
			_choice("沿着日心位置，摊开计算草图", _next_orbit_step, true)
		1:
			_tell("从距离算出椭圆的形状", "这张简化草图固定了轨道方向。近、远日距离为 95 和 105（示意单位）。长半轴 a = (95 + 105)/2 = 100；偏心率 e = (105 − 95)/(105 + 95) = 0.05。")
			_label("太阳在焦点。θ 是从近日方向量起的角度；用 r = a(1 − e²)/(1 + e cos θ) 预测该方向的距离，再对照观测。e 越大，轨道越拉长。", 244, 17, MINT)
			_button("展开草图，调整模型", _next_orbit_step, Rect2(28, 354, 424, 51), true)
		2:
			_tell("让预测穿过观测点", "金线是预测轨道，短线是同一角度的预测与观测之差。用算出的偏心率拉圆金线。", "误差是各点径向距离差的均方根；归档门槛为 3 单位。")
			_label("偏心率 e = %.2f    ·    误差 %.2f 单位" % [eccentricity / 100.0, Fit.rms_error(eccentricity)], 268, 18, MINT)
			_button("拉圆 −0.05", _adjust_orbit.bind(-Fit.STEP), Rect2(28, 311, 201, 51))
			_button("拉长 +0.05", _adjust_orbit.bind(Fit.STEP), Rect2(243, 311, 209, 51))
			_button("盖章，归档这条预测轨道", _file_orbit, Rect2(28, 372, 424, 51), true)
			_button("重看计算草图", _review_orbit, Rect2(28, 433, 424, 51))


func _next_orbit_step() -> void:
	orbit_step += 1
	_advance()


func _review_orbit() -> void:
	orbit_step = 1
	_advance()


func _adjust_orbit(delta: int) -> void:
	var adjusted := clampi(eccentricity + delta, 0, 80)
	if adjusted == eccentricity:
		_retry("已到这张草图可调整的边界。")
		return
	eccentricity = adjusted
	_advance()
	cursor = 0 if delta < 0 else 1
	buttons[cursor].grab_focus()


func _file_orbit() -> void:
	if Fit.rms_error(eccentricity) > Fit.MAX_ERROR:
		_retry("误差超过 3 单位。用算出的偏心率调整，再试着盖章。")
		return
	_answer("E4", "orbit_shape")


func _answer(id: String, relation: String) -> void:
	if id == "E4" and not rules.collect(id):
		_retry("尚缺圆面或位移记录，无法归档轨道。")
		return
	var result := rules.answer(rules.round_index, id, relation)
	if result.ok:
		_advance()
	else:
		_retry(result.feedback)


func _ending() -> void:
	if not final_first:
		_tell("最后一页 · 你的报告", "审查员把新卷宗推到你面前，擦去了那个问号。你们把拟合的轨道放在第一栏：不是因为 B 会动，而是它走的是一条近圆轨道。")
		_choice("把拟合草图夹进卷宗", _first, true)
	else:
		_tell("第二栏 · 补上发现经过", "第一栏：近圆轨道支持行星判断。你还想让后来的读者记住，哪一步让这次发现成为可能？", "选一条真实记录，签署报告。")
		for id in ["E1", "E2", "E5", "E6"]:
			if rules.has(id):
				_choice(data[id].title + "  ·  签署", _finish.bind(id))


func _first() -> void:
	final_first = "E4"
	_advance()


func _finish(id: String) -> void:
	var result := rules.finish(final_first, id)
	if not result.ok:
		_retry(result.feedback)
		return
	final_second = id
	beat = Beat.EPILOGUE
	_advance()


func _reset() -> void:
	rules.reset_battle()
	final_first = ""
	final_second = ""
	beat = Beat.NONE
	orbit_step = 0
	eccentricity = Fit.INITIAL
	archive_id = ""
	_advance()


func _toggle() -> void:
	_page("" if panel else "notes")


func _page(value: String) -> void:
	panel = value
	feedback = ""
	_refresh()


func _journal() -> void:
	if panel == "mission":
		_mission(false)
		return
	if panel == "restart":
		_tell("重写这本日志？", "这会清除当前浏览器里的调查进度，回到三月十三日。", "原件和资料不会删除。")
		_choice("取消，继续调查", _go_back, true, false)
		_choice("确认清空进度", _restart, false, false)
		return
	var ids := rules.evidence_ids
	var index := ids.find(panel) if panel != "notes" else 0
	if ids.is_empty():
		_tell("观测手记", "还没有观测记录。回到调查，比较高倍镜中的两颗星，就能记下第一条线索。")
	else:
		var entry: Dictionary = data[ids[index]]
		_tell(entry.title, entry.summary, "第 %d / %d 条    ·    PDF 物理页 %s" % [index + 1, ids.size(), str(entry.pages)])
		if ids.size() > 1:
			_choice("下一条记录", _page.bind(ids[(index + 1) % ids.size()]))
	_choice("查看任务书", _page.bind("mission"))
	_choice("继续当前进度", _page.bind(""), true)
	_choice("重开冒险", _page.bind("restart"))


func _restart() -> void:
	history.clear()
	rules = GalaxyRules.new()
	scene = 0
	opening = Opening.STREET
	beat = Beat.NONE
	hypothesis = ""
	found = false
	lens = 0
	night = 0
	aligned = false
	aim = Visual.SHIFT
	orbit_step = 0
	eccentricity = Fit.INITIAL
	final_first = ""
	final_second = ""
	archive_id = ""
	panel = ""
	_reset()


func _input(event: InputEvent) -> void:
	if scene == 2 and night and not aligned and not panel and event is InputEventMouse:
		var point: Vector2 = visual.make_input_local(event).position
		if event is InputEventMouseMotion and dragging:
			visual.aim = (drag_aim + point - drag_start).limit_length(66)
			visual.queue_redraw()
			get_viewport().set_input_as_handled()
			return
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed and point.distance_to(Visual.CENTER + aim) <= Visual.APERTURE:
				dragging = true
				drag_start = point
				drag_aim = aim
				get_viewport().set_input_as_handled()
				return
			if not event.pressed and dragging:
				get_viewport().set_input_as_handled()
				_perform_action(_aim_at.bind(drag_aim + point - drag_start))
				return
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_Q: _perform_action(_toggle)
			KEY_BACKSPACE: _go_back()
			KEY_ESCAPE:
				if panel: _toggle()
			KEY_DOWN, KEY_RIGHT, KEY_UP, KEY_LEFT:
				var step := 1 if event.keycode in [KEY_DOWN, KEY_RIGHT] else -1
				for i in buttons.size():
					if buttons[i].has_focus(): cursor = i
				for i in buttons.size():
					cursor = posmod(cursor + step, buttons.size())
					if not buttons[cursor].disabled:
						buttons[cursor].grab_focus()
						break
			_: return
		get_viewport().set_input_as_handled()
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT and not panel:
		if (opening == Opening.DONE and scene == 0 and not found) or (scene == 2 and aligned and night and not rules.has("E2")):
			var point: Vector2 = visual.make_input_local(event).position
			for i in 3:
				var target: Vector2 = Visual.MOVED if scene == 2 and i == 1 else Visual.STARS[i]
				if point.distance_to(target) < 32:
					get_viewport().set_input_as_handled()
					_perform_action(_pick.bind(i))
					return


func _save() -> void:
	var state := _snapshot()
	state["back_stack"] = history.duplicate(true)
	var json := JSON.stringify(state)
	if OS.has_feature("web"):
		if not JavaScriptBridge.eval("try{localStorage.setItem('galaxy-progress',%s);true}catch(e){false}" % JSON.stringify(json), true):
			storage_warning = "无法保存进度，请勿刷新。"
	else:
		var file := FileAccess.open(SAVE, FileAccess.WRITE)
		if file: file.store_string(json)
		else: storage_warning = "无法保存进度，请勿退出。"


func _restore() -> void:
	var text := ""
	if OS.has_feature("web"):
		text = str(JavaScriptBridge.eval("try{localStorage.getItem('galaxy-progress')||''}catch(e){'unavailable'}", true))
	elif FileAccess.file_exists(SAVE):
		text = FileAccess.get_file_as_string(SAVE)
	if text.is_empty(): return
	var state = JSON.parse_string(text)
	if not state is Dictionary:
		storage_warning = "无法读取存档，已从第一夜开始。"
		return
	_restore_progress(state)
	_restore_snapshot_panel(state)
	_restore_history(state.get("back_stack", []))


func _restore_history(saved_history: Variant) -> void:
	history.clear()
	if not saved_history is Array:
		return
	for item in saved_history.slice(maxi(0, saved_history.size() - MAX_HISTORY)):
		if _valid_snapshot(item):
			history.append(item)


func _valid_snapshot(value: Variant) -> bool:
	if not value is Dictionary or not value.get("evidence", []) is Array:
		return false
	var scene_value: Variant = value.get("scene", -1)
	var evidence: Array = value.get("evidence", [])
	if not scene_value is int and not scene_value is float:
		return false
	var scene_number := float(scene_value)
	if not is_finite(scene_number) or scene_number != floorf(scene_number) or scene_number < 0 or scene_number > 3:
		return false
	for id in evidence:
		if not id is String or not data.has(id):
			return false
	return true


func _restore_snapshot_panel(state: Dictionary) -> void:
	var saved_panel := str(state.get("panel", ""))
	panel = saved_panel if saved_panel in ["", "notes", "mission", "restart"] or data.has(saved_panel) else ""
	var saved_feedback: Variant = state.get("feedback", "")
	feedback = str(saved_feedback).substr(0, 500) if saved_feedback is String else ""


func _restore_snapshot(state: Dictionary) -> void:
	_restore_progress(state)
	_restore_snapshot_panel(state)


func _restore_progress(state: Dictionary) -> void:
	rules = GalaxyRules.new()
	scene = 0
	opening = Opening.STREET
	beat = Beat.NONE
	hypothesis = ""
	found = false
	lens = 0
	night = 0
	aligned = false
	aim = Visual.SHIFT
	orbit_step = 0
	eccentricity = Fit.INITIAL
	final_first = ""
	final_second = ""
	archive_id = ""
	var ids = state.get("evidence", [])
	if ids is Array:
		for id in data:
			if ids.has(id): rules.collect(id)
		for id in ids:
			if id in ["E5", "E6"] and rules.has(id): archive_id = id
	hypothesis = state.get("hypothesis", "") if state.get("hypothesis") in GUESSES else ""
	if not hypothesis and state.get("briefing") == true: hypothesis = "暂不判断"
	found = not hypothesis.is_empty() or state.get("found") == true
	opening = Opening.DONE if found else clampi(int(str(state.get("opening", Opening.STREET))), Opening.STREET, Opening.DONE)
	scene = clampi(int(str(state.get("scene", 0))), 0, 3) if hypothesis else 0
	if scene >= 2 and not rules.has("E1"): scene = 1
	if scene == 3 and not rules.can_archive(): scene = 2
	lens = clampi(int(str(state.get("lens", 0))), 0, 2)
	night = int(state.get("night") == 1 or rules.has("E2"))
	aligned = night == 1 and (state.get("aligned") == true or rules.has("E2"))
	var saved_aim = state.get("aim")
	if aligned:
		aim = Vector2.ZERO
	elif saved_aim is Array and saved_aim.size() == 2 and (saved_aim[0] is float or saved_aim[0] is int) and (saved_aim[1] is float or saved_aim[1] is int):
		var pointing := Vector2(saved_aim[0], saved_aim[1])
		if pointing.is_finite():
			aim = pointing.limit_length(66)
	orbit_step = clampi(int(str(state.get("orbit_step", 0))), 0, 2)
	eccentricity = clampi(int(str(state.get("eccentricity", Fit.INITIAL))), 0, 80)
	var saved_beat := int(str(state.get("beat", Beat.NONE)))
	if (scene == 1 and saved_beat == Beat.WORKSHOP) or (scene == 2 and saved_beat == Beat.CLOUDS) or (scene == 3 and saved_beat == Beat.COURIER):
		beat = saved_beat
	var rounds := int(str(state.get("round", 0)))
	if rules.can_archive() and rounds >= 1: rules.answer(0, "E2", "same_reference")
	if rules.has("E4") and rounds >= 2: rules.answer(1, "E4", "orbit_shape")
	if rules.round_index == 2 and rounds >= 3 and (rules.has("E5") or rules.has("E6")):
		rules.answer(2, "E5" if rules.has("E5") else "E6", "seen_not_recognized")
		if state.get("first") == "E4": final_first = "E4"
		if state.get("finished") == true and rules.finish(str(state.get("first")), str(state.get("second"))).ok:
			final_first = state.first
			final_second = state.second
			scene = 3
			beat = Beat.EPILOGUE if saved_beat == Beat.EPILOGUE else Beat.NONE


func _send(type: String) -> void:
	if not OS.has_feature("web"): return
	var payload := {"source":"galaxy-godot", "type":type, "scene":scene, "evidence":rules.evidence_ids, "round":rules.round_index, "finished":rules.finished}
	JavaScriptBridge.eval("window.parent.postMessage(%s,window.location.origin)" % JSON.stringify(payload), true)
